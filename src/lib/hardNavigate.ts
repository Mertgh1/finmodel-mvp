/**
 * Full page load after signing in or out, so the request proxy sees the new session cookies
 * (a client-side route change would reuse the old session state).
 */
export function hardNavigate(path: string) {
  window.location.assign(path);
}
