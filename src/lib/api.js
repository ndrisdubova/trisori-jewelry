// Calls to the Trisori API (the backend folder).
// While developing, Vite passes /api to the backend on port 4000 (see vite.config.js).
// On the live site the API's address comes from VITE_API_URL. Until it is set, the website keeps
// everything in the visitor's browser instead (see db.js).
import { load, remove, save } from './storage.js';

const configured = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
const BASE = configured || (import.meta.env.DEV ? '' : null);

export const apiAvailable = BASE !== null;

// A full address for something the API serves, e.g. an uploaded photo ("/api/media/<id>").
export const apiUrl = (path) => `${BASE ?? ''}${path}`;

// A failed request: `status` is the HTTP status, `data` the server's answer (e.g. a `reason`).
// A network failure (server unreachable) throws a TypeError instead, with no status.
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/* ---------- The signed-in customer's token ---------- */

const CUSTOMER_TOKEN_KEY = 'trisori:auth';

export function customerToken() {
  const saved = load(CUSTOMER_TOKEN_KEY, null);
  return saved && saved.expiresAt > Date.now() ? saved.token : null;
}
export const saveCustomerToken = ({ token, expiresAt }) => save(CUSTOMER_TOKEN_KEY, { token, expiresAt });
export const forgetCustomerToken = () => remove(CUSTOMER_TOKEN_KEY);

// options: method, body (JSON), raw (a Blob/File sent as it is), token, customer (send the
// customer's token), signal.
export async function api(path, { method = 'GET', body, raw, token, customer, signal } = {}) {
  if (!apiAvailable) throw new Error('The API is not set up for this website yet.');
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (raw) headers['Content-Type'] = raw.type || 'application/octet-stream';
  const bearer = token ?? (customer ? customerToken() : null);
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: raw ?? (body ? JSON.stringify(body) : undefined),
    signal,
  });
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data);
  return data;
}
