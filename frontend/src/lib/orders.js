export const ORDER_STEPS = [
  { key: 'placed', title: 'Order placed', subtitle: 'We have received your order.' },
  { key: 'confirmed', title: 'Confirmed', subtitle: 'Your order has been confirmed by our atelier.' },
  { key: 'preparing', title: 'Being prepared', subtitle: 'Your pieces are being polished and gift-wrapped.' },
  { key: 'shipping', title: 'Out for delivery', subtitle: 'Your courier is on the way. Please have cash ready.' },
  { key: 'delivered', title: 'Delivered', subtitle: 'Paid in cash. Enjoy your Trisori jewelry.' },
];

export const STATUS_LABELS = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  shipping: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const isCancelled = (order) => order.status === 'cancelled' || Boolean(order.cancelledAt);

export function getOrderStatus(order, _now) {
  if (isCancelled(order)) {
    return { key: 'cancelled', index: -1, progress: 0, label: STATUS_LABELS.cancelled };
  }
  const index = Math.max(0, ORDER_STEPS.findIndex((s) => s.key === (order.status ?? 'placed')));
  const step = ORDER_STEPS[index];
  return {
    key: step.key,
    index,
    step,
    progress: index / (ORDER_STEPS.length - 1),
    label: STATUS_LABELS[step.key],
  };
}

export function stepTime(order, key) {
  if (key === 'placed') return order.createdAt;
  const entry = [...(order.history ?? [])].reverse().find((h) => h.key === key);
  return entry?.at ?? null;
}

export const isActive = (order) => {
  const { key } = getOrderStatus(order);
  return key !== 'delivered' && key !== 'cancelled';
};

export const canCancel = (order) => {
  const { key } = getOrderStatus(order);
  return key === 'placed' || key === 'confirmed';
};

export function withStatus(order, key, at = Date.now()) {
  return {
    ...order,
    status: key,
    history: [...(order.history ?? []), { key, at }],
    cancelledAt: key === 'cancelled' ? (order.cancelledAt ?? at) : null,
  };
}

export const generateOrderId = () => `TR${Math.floor(100000 + Math.random() * 900000)}`;

export const itemCount = (order) => order.items.reduce((n, i) => n + i.qty, 0);
