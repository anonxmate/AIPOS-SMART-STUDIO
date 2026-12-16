import type { RequestHandler } from 'express';

/**
 * Refuses request paths that are not already in plain form: `.` or `..` segments, empty
 * segments (`//`), backslashes, or percent-encoded dots, slashes and backslashes.
 *
 * Why: Express matches routes on the path exactly as sent, while Better Auth rebuilds the
 * URL with WHATWG rules, which resolve `./`, `../` and `%2e`. Without this, a path such as
 * /api/auth/./two-factor/enable would miss our guard but still reach Better Auth's handler.
 * Browsers and our client always send plain paths, so refusing the rest costs nothing.
 */
const ENCODED_SEPARATOR = /%(2e|2f|5c)/i;

export function isPlainPath(path: string): boolean {
  if (path.includes('\\') || path.includes('//') || ENCODED_SEPARATOR.test(path)) return false;
  return !path.split('/').some((segment) => segment === '.' || segment === '..');
}

export const rejectNonCanonicalPath: RequestHandler = (req, res, next) => {
  const path = req.originalUrl.split('?')[0] ?? '';
  if (!isPlainPath(path)) {
    res.status(400).json({ error: 'Bad request path.' });
    return;
  }
  next();
};
