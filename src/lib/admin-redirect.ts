/**
 * The one permanent founder dashboard address is `<site>/admin`. Sign-in links always return there, so the redirect address Supabase
 * must allow is a single, predictable one (`<site>/admin`, covered by `<site>/**`), never a deeper page that may not be allow-listed.
 * Pure and unit-tested.
 */
export const ADMIN_HOME = "/admin";
export const magicLinkTarget = (origin: string): string => `${origin.replace(/\/$/, "")}${ADMIN_HOME}`;

/**
 * A sign-in that returns to the wrong page of the SAME site (for example the storefront home) carries its tokens or its error in the
 * address fragment (this app uses the implicit flow, so a `?code=` query is never part of sign-in and is left alone). Forward only that case to the dashboard, with the fragment intact so the session is still picked up.
 * Normal storefront visits never match: they have no auth fragment.
 */
export function forwardToAdmin(pathname: string, hash: string, search: string): string | null {
  if (pathname.startsWith("/admin")) return null;
  const h = hash.replace(/^#/, "");
  const authFragment = /(^|&)(access_token|refresh_token)=/.test(h) || (/(^|&)error_code=/.test(h) && /(^|&)error=/.test(h));
  if (!authFragment) return null;
  return `${ADMIN_HOME}${search}${hash}`;
}
