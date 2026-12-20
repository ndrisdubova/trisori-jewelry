import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import {
  MAX_PER_ORDER,
  getProduct,
  isTracked,
  maxQty,
  refreshCatalog,
  returnStock,
  takeStock,
  useProducts,
} from '../lib/catalog.js';
import { GUEST, KEYS } from '../lib/keys.js';
import { load, save } from '../lib/storage.js';
import { ONLINE, subscribe, write } from '../lib/db.js';
import { ApiError, api } from '../lib/api.js';
import { computeDiscount } from '../lib/coupons.js';
import { generateOrderId, withStatus } from '../lib/orders.js';
import { itemKey, lineKey } from '../lib/personalize.js';
import { isAdminEmail } from '../admin/auth.js';

// Bag, orders and saved address. The bag is kept in this browser. With the server, orders are
// placed there (it checks prices and stock and keeps them in the database) and this browser
// keeps a copy; without it, orders are kept in this browser.
const StoreContext = createContext(null);

// The most bag line `key` can hold: for a counted piece, what's left after the bag's other
// lines of the same piece (the same piece with different words makes separate lines).
function lineMax(cart, product, key) {
  if (!isTracked(product)) return MAX_PER_ORDER;
  const others = cart
    .filter((i) => i.productId === product.id && itemKey(i) !== key)
    .reduce((n, i) => n + i.qty, 0);
  return Math.max(0, Math.min(maxQty(product), product.stock - others));
}

function loadFor(owner) {
  const signedIn = owner !== GUEST;
  return {
    owner,
    cart: load(KEYS.cart(owner), []),
    orders: signedIn ? load(KEYS.orders(owner), []) : [],
    address: signedIn ? load(KEYS.address(owner), null) : null,
  };
}

export function StoreProvider({ children }) {
  const { user } = useAuth();
  const owner = user?.email ?? GUEST;
  const [state, setState] = useState(() => loadFor(owner));
  const products = useProducts(); // the bag follows the live catalogue (price changes, removed pieces)

  // Pick up changes made elsewhere in this browser, e.g. the admin updating an order's status.
  useEffect(
    () =>
      subscribe((e) => {
        const key = e.detail ?? e.key;
        if (key === KEYS.orders(owner)) setState((s) => ({ ...s, orders: load(KEYS.orders(s.owner), []) }));
        if (key === KEYS.cart(owner)) setState((s) => ({ ...s, cart: load(KEYS.cart(s.owner), []) }));
        if (key === KEYS.address(owner)) setState((s) => ({ ...s, address: load(KEYS.address(s.owner), null) }));
      }),
    [owner]
  );

  // With the server: the customer's orders, fresh each visit (the admin may have changed a status).
  useEffect(() => {
    if (!ONLINE || owner === GUEST || isAdminEmail(owner)) return;
    let alive = true;
    api('/orders/mine', { customer: true })
      .then(({ orders }) => alive && write(KEYS.orders(owner), orders))
      .catch(() => {}); // offline: the last copy stays
    return () => {
      alive = false;
    };
  }, [owner]);

  // Switch to the right person's data when someone signs in or out.
  if (state.owner !== owner) setState(loadFor(owner));

  const updateCart = useCallback((fn) => {
    setState((s) => {
      const cart = fn(s.cart);
      save(KEYS.cart(s.owner), cart);
      return { ...s, cart };
    });
  }, []);

  // `personalization` ({ text, font }) is only for personalized pieces. Each bag line has a `key`:
  // the same piece with different words or fonts makes separate lines.
  const addToCart = useCallback(
    (productId, qty = 1, personalization = null) =>
      updateCart((cart) => {
        const key = lineKey(productId, personalization);
        const existing = cart.find((i) => itemKey(i) === key);
        const max = lineMax(cart, getProduct(productId), key);
        const next = Math.min(max, (existing?.qty ?? 0) + qty);
        if (next <= (existing?.qty ?? 0)) return cart;
        return existing
          ? cart.map((i) => (itemKey(i) === key ? { ...i, qty: next } : i))
          : [...cart, { key, productId, qty: next, ...(personalization ? { personalization } : {}) }];
      }),
    [updateCart]
  );

  const updateQty = useCallback(
    (key, qty) =>
      updateCart((cart) =>
        qty <= 0
          ? cart.filter((i) => itemKey(i) !== key)
          : cart.map((i) =>
              itemKey(i) === key ? { ...i, qty: Math.max(1, Math.min(lineMax(cart, getProduct(i.productId), key), qty)) } : i
            )
      ),
    [updateCart]
  );

  const removeFromCart = useCallback(
    (key) => updateCart((cart) => cart.filter((i) => itemKey(i) !== key)),
    [updateCart]
  );

  // Keeps a placed or changed order (from the server) in this browser.
  const keepOrder = useCallback((order, { fromCart = false, address } = {}) => {
    setState((s) => {
      const orders = [order, ...s.orders.filter((o) => o.id !== order.id)].sort((a, b) => b.createdAt - a.createdAt);
      const cart = fromCart ? [] : s.cart;
      save(KEYS.orders(s.owner), orders);
      save(KEYS.cart(s.owner), cart);
      if (address) save(KEYS.address(s.owner), address);
      return { ...s, orders, cart, address: address ?? s.address };
    });
  }, []);

  // items: [{ productId, qty, personalization? }]. Prices are copied into the order when it is placed.
  // Throws with `short` (pieces there aren't enough of) or `couponProblem` (the code can't be used).
  const placeOrder = useCallback(
    async ({ items, address, coupon, fromCart }) => {
      if (state.owner === GUEST) throw new Error('Please sign in to place an order.');
      if (ONLINE) {
        let order;
        try {
          ({ order } = await api('/orders', {
            method: 'POST',
            customer: true,
            body: { items, address, couponCode: coupon?.code ?? null },
          }));
        } catch (err) {
          const why = err instanceof ApiError ? err.data : null;
          if (why?.reason === 'stock') throw Object.assign(new Error('Not enough in stock'), { short: why.short });
          if (err.status === 422) throw Object.assign(new Error('Coupon'), { couponProblem: why });
          if (why?.reason === 'missing') throw new Error('A piece in your order is no longer available.');
          throw new Error('We couldn’t place your order. Please check your connection and try again.', { cause: err });
        } finally {
          refreshCatalog().catch(() => {}); // stock has changed
        }
        keepOrder(order, { fromCart, address });
        return order;
      }
      const lines = items
        .map(({ productId, qty, personalization }) => {
          const p = getProduct(productId);
          return (
            p && {
              productId,
              qty,
              name: p.name,
              price: p.price,
              image: p.image,
              material: p.material,
              ...(personalization ? { personalization } : {}),
            }
          );
        })
        .filter(Boolean);
      // Throws, placing nothing, if someone else bought the last pieces meanwhile.
      takeStock(lines);
      const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
      const discount = computeDiscount(coupon, subtotal);
      let id = generateOrderId();
      while (state.orders.some((o) => o.id === id)) id = generateOrderId();
      const order = {
        id,
        createdAt: Date.now(),
        status: 'placed',
        history: [],
        items: lines,
        subtotal,
        discount,
        coupon: coupon
          ? { code: coupon.code, type: coupon.type, value: coupon.value, minSubtotal: coupon.minSubtotal ?? 0 }
          : null,
        delivery: 0,
        total: subtotal - discount,
        payment: 'cash',
        address,
      };
      setState((s) => {
        const orders = [order, ...s.orders.filter((o) => o.id !== order.id)];
        const cart = fromCart ? [] : s.cart;
        save(KEYS.orders(s.owner), orders);
        save(KEYS.cart(s.owner), cart);
        save(KEYS.address(s.owner), address);
        return { ...s, orders, cart, address };
      });
      return order;
    },
    [state.owner, state.orders, keepOrder]
  );

  const cancelOrder = useCallback(
    async (orderId) => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order || order.cancelledAt) return;
      if (ONLINE) {
        const { order: cancelled } = await api(`/orders/${orderId}/cancel`, { method: 'POST', customer: true });
        keepOrder(cancelled);
        refreshCatalog().catch(() => {});
        return;
      }
      returnStock(order.items);
      setState((s) => {
        const orders = s.orders.map((o) =>
          o.id === orderId && !o.cancelledAt ? withStatus(o, 'cancelled') : o
        );
        save(KEYS.orders(s.owner), orders);
        return { ...s, orders };
      });
    },
    [state.orders, keepOrder]
  );

  const value = useMemo(() => {
    const lines = state.cart
      .map((i) => ({ ...i, key: itemKey(i), product: products.find((p) => p.id === i.productId) }))
      // A personalized piece without its words can't be made, so it is left out.
      .filter((i) => i.product && (!i.product.personalize || i.personalization));
    // Fit each line to the stock left, in bag order. Lines with nothing left can't be checked out.
    const used = new Map();
    const fitted = lines.map((i) => {
      const left = isTracked(i.product) ? i.product.stock - (used.get(i.product.id) ?? 0) : MAX_PER_ORDER;
      const qty = Math.max(0, Math.min(i.qty, left, MAX_PER_ORDER));
      used.set(i.product.id, (used.get(i.product.id) ?? 0) + qty);
      return { ...i, qty };
    });
    const cartItems = fitted
      .filter((i) => i.qty > 0)
      .map((i) => ({ ...i, max: lineMax(fitted, i.product, i.key) }));
    return {
      cartItems,
      unavailableItems: fitted.filter((i) => i.qty === 0),
      // How many more of a piece (with these words) can go in the bag.
      roomFor: (product, personalization = null) => {
        const key = lineKey(product.id, personalization);
        const inLine = fitted.find((i) => i.key === key)?.qty ?? 0;
        return Math.max(0, lineMax(fitted, product, key) - inLine);
      },
      cartCount: cartItems.reduce((n, i) => n + i.qty, 0),
      subtotal: cartItems.reduce((sum, i) => sum + i.product.price * i.qty, 0),
      orders: state.orders,
      savedAddress: state.address,
      getOrder: (id) => state.orders.find((o) => o.id === id),
      addToCart,
      updateQty,
      removeFromCart,
      placeOrder,
      cancelOrder,
    };
  }, [state, products, addToCart, updateQty, removeFromCart, placeOrder, cancelOrder]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}
