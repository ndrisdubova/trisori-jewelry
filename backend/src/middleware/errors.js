// The last two handlers: unknown routes, then any error thrown in a route.
import { isProduction } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// An error with a `status` (e.g. 400) is the client's mistake and its message is shown.
// Anything else is a server fault: logged, and only a general message is sent.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Invalid JSON in the request body.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.' });
  }
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: status >= 500 && isProduction ? 'Something went wrong.' : err.message,
  });
}
