// Calls to the Trisori API (the backend folder).
// While developing, Vite passes /api to the backend on port 4000 (see vite.config.js).
// On the live site the API's address comes from VITE_API_URL; until it is set, calls are skipped.
const configured = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
const BASE = configured || (import.meta.env.DEV ? '' : null);

export const apiAvailable = BASE !== null;

// A failed request: `status` is the HTTP status, `data` the server's answer (e.g. a `reason`).
// A network failure (server unreachable) throws a TypeError instead, with no status.
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function api(path, { method = 'GET', body, token, signal } = {}) {
  if (!apiAvailable) throw new Error('The API is not set up for this website yet.');
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data);
  return data;
}

// Tells the store owner about a new order (by email). Runs in the background: the order is
// already placed, so a failure here is only logged.
export function notifyNewOrder(order, customer) {
  if (!apiAvailable) return;
  const body = {
    id: order.id,
    createdAt: order.createdAt,
    items: order.items.map(({ productId, name, material, price, qty, personalization }) => ({
      productId,
      name,
      material,
      price,
      qty,
      personalization: personalization ?? null,
    })),
    subtotal: order.subtotal,
    discount: order.discount,
    total: order.total,
    coupon: order.coupon,
    address: order.address,
    customer: { name: customer.name, email: customer.email },
  };
  api('/orders/notify', { method: 'POST', body }).catch((err) => {
    console.warn(`Order ${order.id}: the store could not be emailed (${err.message}).`);
  });
}
