import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { MAX_PER_ORDER, getProduct, isTracked, maxQty, returnStock, takeStock, useProducts } from '../lib/catalog.js';
import { GUEST, KEYS } from '../lib/keys.js';
import { load, save } from '../lib/storage.js';
import { subscribe } from '../lib/db.js';
import { computeDiscount } from '../lib/coupons.js';
import { generateOrderId, withStatus } from '../lib/orders.js';
import { itemKey, lineKey } from '../lib/personalize.js';
import { notifyNewOrder } from '../lib/api.js';

// Bag, orders and saved address. Kept in this browser until the admin side exists;
// `placeOrder` is the single place to connect to it later.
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
      }),
    [owner]
  );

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

  // items: [{ productId, qty, personalization? }]. Prices are copied into the order when it is placed.
  const placeOrder = useCallback(
    ({ items, address, coupon, fromCart }) => {
      if (state.owner === GUEST) throw new Error('Please sign in to place an order.');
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
      notifyNewOrder(order, { name: user?.name || address.fullName, email: state.owner });
      return order;
    },
    [state.owner, state.orders, user]
  );

  const cancelOrder = useCallback(
    (orderId) => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order || order.cancelledAt) return;
      returnStock(order.items);
      setState((s) => {
        const orders = s.orders.map((o) =>
          o.id === orderId && !o.cancelledAt ? withStatus(o, 'cancelled') : o
        );
        save(KEYS.orders(s.owner), orders);
        return { ...s, orders };
      });
    },
    [state.orders]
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
