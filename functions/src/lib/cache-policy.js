// Cache-Control policy for responses from the nextApp function.
//
// Firebase Hosting only stores a function response on its CDN when the
// response is `public`; anything else is treated as private. Hosting also
// "automatically clears all your cached content across the CDN" whenever the
// site is redeployed (https://firebase.google.com/docs/hosting/manage-cache),
// which is why prerendered HTML can carry a year-long s-maxage: every
// `firebase deploy --only functions,hosting` release purges it. A
// functions-only deploy does NOT purge the CDN, so prerendered HTML would stay
// on the old build until the next Hosting release.
//
// max-age=0 keeps browsers revalidating; only the shared CDN holds copies.

const STATIC_PAGE = "public, max-age=0, s-maxage=31536000";
const DYNAMIC = "public, max-age=0, s-maxage=300, stale-while-revalidate=86400";
const PRIVATE = "private, no-store";

// Owner-only screens. Their HTML is not secret, but they are never cached so
// a sign-in or draft screen can't be pinned to an old build or shared copy.
const PRIVATE_PAGES = new Set(["/post", "/work/new"]);
// Error pages render through Next with 4xx/5xx statuses; never cache them.
const ERROR_PAGES = new Set(["/404", "/500", "/_error"]);

const DETAIL_PAGE = /^\/(blog|work)\/([^/]+)$/;
// Client-side navigation fetches getServerSideProps data from here.
const DETAIL_DATA = /^\/_next\/data\/[^/]+\/(blog|work)\/([^/]+)\.json$/;
const PUBLIC_API = /^\/api\/(posts|work)(\/.*)?$/;

/**
 * Pages Next prerendered to HTML (no getServerSideProps), read from
 * .next/server/pages-manifest.json. Owner and error pages are left out.
 */
function staticPagesFromManifest(manifest) {
  const pages = new Set();
  for (const [route, file] of Object.entries(manifest || {})) {
    if (typeof file !== "string" || !file.endsWith(".html")) continue;
    if (PRIVATE_PAGES.has(route) || ERROR_PAGES.has(route)) continue;
    pages.add(route);
  }
  return pages;
}

/**
 * The Cache-Control a request should get before any handler runs.
 * Returns null when the function should leave the header to Next/Express
 * (e.g. /_next/static, /_next/image, Apple Music API).
 */
function cacheIntent({ method, path, headers = {}, staticPages = new Set() }) {
  if (method !== "GET" && method !== "HEAD") return PRIVATE;
  // Anything identifying a viewer stays out of the shared cache. Hosting only
  // forwards the `__session` cookie; this site sets no cookies, but stay safe.
  if (headers.authorization || headers.cookie) return PRIVATE;

  if (PRIVATE_PAGES.has(path)) return PRIVATE;

  const data = DETAIL_DATA.exec(path);
  if (data) return data[1] === "work" && data[2] === "new" ? PRIVATE : DYNAMIC;
  if (path.startsWith("/_next/")) return null;

  if (staticPages.has(path)) return STATIC_PAGE;

  const detail = DETAIL_PAGE.exec(path);
  if (detail) return detail[1] === "work" && detail[2] === "new" ? PRIVATE : DYNAMIC;

  if (PUBLIC_API.test(path)) return DYNAMIC;
  return null;
}

/**
 * What to do with Cache-Control at the moment headers are written.
 * Returns the value to set, or undefined to leave the current header alone.
 */
function finalCacheControl(intent, statusCode, current) {
  if (statusCode >= 400) return PRIVATE;
  if (intent === PRIVATE) return PRIVATE;
  // Redirects and other non-success responses must not inherit our public
  // value. Next's own headers on them are left alone.
  const success = (statusCode >= 200 && statusCode < 300) || statusCode === 304;
  if (!success && current === intent && intent) return PRIVATE;
  return undefined;
}

module.exports = {
  STATIC_PAGE,
  DYNAMIC,
  PRIVATE,
  staticPagesFromManifest,
  cacheIntent,
  finalCacheControl,
};
