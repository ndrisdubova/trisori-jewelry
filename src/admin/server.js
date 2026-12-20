import { ApiError, api, apiAvailable } from '../lib/api.js';
import { read, useStored, write } from '../lib/db.js';

const TOKEN_KEY = 'trisori:admin-server';

export { apiAvailable };

const current = (saved) => (saved && saved.expiresAt > Date.now() ? saved.token : null);

export const serverToken = () => current(read(TOKEN_KEY, null));
export const useServerToken = () => current(useStored(TOKEN_KEY, null));

export const rememberServer = ({ token, expiresAt }) => write(TOKEN_KEY, { token, expiresAt });

export const forgetServer = () => {
  if (read(TOKEN_KEY, null)) write(TOKEN_KEY, undefined);
};

export async function connectServer(password, { signal } = {}) {
  try {
    const { token, expiresAt } = await api('/admin/login', { method: 'POST', body: { password }, signal });
    write(TOKEN_KEY, { token, expiresAt });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new Error('The server can’t be reached. Is it running?', { cause: err });
  }
}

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
