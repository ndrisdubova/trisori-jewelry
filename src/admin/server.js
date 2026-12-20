// The admin's connection to the server (the backend folder). The admin password is checked there
// too, and the server gives back a token (valid 8 hours) that admin requests carry. It is fetched
// when the admin signs in; if the server was down then, the Coupons page asks for the password again.
import { ApiError, api, apiAvailable } from '../lib/api.js';
import { read, useStored, write } from '../lib/db.js';

const TOKEN_KEY = 'trisori:admin-server';

export { apiAvailable };

const current = (saved) => (saved && saved.expiresAt > Date.now() ? saved.token : null);

export const serverToken = () => current(read(TOKEN_KEY, null));
export const useServerToken = () => current(useStored(TOKEN_KEY, null));

export const forgetServer = () => {
  if (read(TOKEN_KEY, null)) write(TOKEN_KEY, undefined);
};

// Signs the admin in on the server. Throws with the server's message (wrong password, locked...).
export async function connectServer(password, { signal } = {}) {
  try {
    const { token, expiresAt } = await api('/admin/login', { method: 'POST', body: { password }, signal });
    write(TOKEN_KEY, { token, expiresAt });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new Error('The server can’t be reached. Is it running?', { cause: err });
  }
}

// Same, for the sign-in page: never stops the admin from signing in to the website.
export async function tryConnectServer(password) {
  if (!apiAvailable) return;
  try {
    await connectServer(password, { signal: AbortSignal.timeout(4000) });
  } catch {
    // The Coupons page will ask again.
  }
}

// An admin request. A rejected token (expired, or the server's secret changed) is forgotten,
// so the page shows the password form again.
export async function adminApi(path, options = {}) {
  const token = serverToken();
  if (!token) throw new ApiError('Please sign in again.', 401, {});
  try {
    return await api(path, { ...options, token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) forgetServer();
    if (!(err instanceof ApiError)) throw new Error('The server can’t be reached. Is it running?', { cause: err });
    throw err;
  }
}
