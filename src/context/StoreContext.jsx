import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { getProduct, useProducts } from '../lib/catalog.js';
import { GUEST, KEYS } from '../lib/keys.js';
import { load, save } from '../lib/storage.js';
import { subscribe } from '../lib/db.js';
import { computeDiscount } from '../lib/coupons.js';
import { generateOrderId, withStatus } from '../lib/orders.js';
import { itemKey, lineKey } from '../lib/personalize.js';

// Bag, orders and saved address. Kept in this browser until the admin side exists;
// `placeOrder` is the single place to connect to it later.
const StoreContext = createContext(null);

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
        return existing
          ? cart.map((i) => (itemKey(i) === key ? { ...i, qty: Math.min(10, i.qty + qty) } : i))
          : [
              ...cart,
              { key, productId, qty: Math.min(10, qty), ...(personalization ? { personalization } : {}) },
            ];
      }),
    [updateCart]
  );

  const updateQty = useCallback(
    (key, qty) =>
      updateCart((cart) =>
        qty <= 0
          ? cart.filter((i) => itemKey(i) !== key)
          : cart.map((i) => (itemKey(i) === key ? { ...i, qty: Math.min(10, qty) } : i))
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
        coupon: coupon ? { code: coupon.code, description: coupon.description } : null,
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
    [state.owner, state.orders]
  );

  const cancelOrder = useCallback((orderId) => {
    setState((s) => {
      const orders = s.orders.map((o) =>
        o.id === orderId && !o.cancelledAt ? withStatus(o, 'cancelled') : o
      );
      save(KEYS.orders(s.owner), orders);
      return { ...s, orders };
    });
  }, []);

  const value = useMemo(() => {
    const cartItems = state.cart
      .map((i) => ({ ...i, key: itemKey(i), product: products.find((p) => p.id === i.productId) }))
      // A personalized piece without its words can't be made, so it is left out.
      .filter((i) => i.product && (!i.product.personalize || i.personalization));
    return {
      cartItems,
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
