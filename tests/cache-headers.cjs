const assert = require("node:assert/strict");
const {
  STATIC_PAGE, DYNAMIC, PRIVATE,
  staticPagesFromManifest, cacheIntent, finalCacheControl,
} = require("../functions/src/lib/cache-policy");

// Same shape as .next/server/pages-manifest.json from `next build`.
const staticPages = staticPagesFromManifest({
  "/_app": "pages/_app.js",
  "/blog": "pages/blog.html",
  "/": "pages/index.html",
  "/music-preview": "pages/music-preview.html",
  "/portfolio": "pages/portfolio.html",
  "/post": "pages/post.html",
  "/work/new": "pages/work/new.html",
  "/work": "pages/work.html",
  "/_error": "pages/_error.js",
  "/work/[slug]": "pages/work/[slug].js",
  "/blog/[slug]": "pages/blog/[slug].js",
  "/_document": "pages/_document.js",
  "/404": "pages/404.html",
  "/500": "pages/500.html",
});
assert.deepEqual([...staticPages].sort(), ["/", "/blog", "/music-preview", "/portfolio", "/work"]);
assert.equal(staticPagesFromManifest(undefined).size, 0);

const intent = (path, method = "GET", headers = {}) => cacheIntent({ method, path, headers, staticPages });

// Prerendered HTML: CDN-cached until the next Hosting release purges it.
for (const path of ["/", "/portfolio", "/work", "/blog", "/music-preview"]) {
  assert.equal(intent(path), STATIC_PAGE, path);
  assert.equal(intent(path, "HEAD"), STATIC_PAGE, path);
}
// getServerSideProps pages, their client-navigation data and public read APIs.
for (const path of ["/blog/x", "/work/x", "/_next/data/BUILD/blog/x.json", "/_next/data/BUILD/work/x.json",
  "/api/work", "/api/posts", "/api/work/slug/x", "/api/posts/slug/x", "/api/posts/1"]) {
  assert.equal(intent(path), DYNAMIC, path);
}
// Owner screens, writes, and anything identifying the viewer stay private.
for (const path of ["/work/new", "/post", "/_next/data/BUILD/work/new.json"]) assert.equal(intent(path), PRIVATE, path);
for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
  assert.equal(intent("/api/work", method), PRIVATE, method);
  assert.equal(intent("/", method), PRIVATE, method);
}
for (const headers of [{ authorization: "Bearer t" }, { cookie: "__session=s" }]) {
  for (const path of ["/", "/blog/x", "/api/work", "/api/posts/slug/x"]) assert.equal(intent(path, "GET", headers), PRIVATE, path);
}
// Left to Next/Express: hashed assets (Next marks them immutable), image optimizer, other APIs, unknown routes.
for (const path of ["/_next/static/chunks/a.js", "/_next/image", "/api/apple-music/playlist/p", "/unknown", "/blog/x/y", "/404"]) {
  assert.equal(intent(path), null, path);
}
// Without a manifest (dev) nothing static is cached.
assert.equal(cacheIntent({ method: "GET", path: "/", headers: {} }), null);

// Header-write time: errors are never cached, whatever was planned or set.
for (const status of [400, 401, 403, 404, 409, 500, 503]) {
  for (const planned of [STATIC_PAGE, DYNAMIC, PRIVATE, null]) {
    assert.equal(finalCacheControl(planned, status, planned || undefined), PRIVATE, `${status} ${planned}`);
  }
}
assert.equal(finalCacheControl(PRIVATE, 200, PRIVATE), PRIVATE);
// Success keeps whatever is set (ours, or Next's own if it chose one).
assert.equal(finalCacheControl(STATIC_PAGE, 200, STATIC_PAGE), undefined);
assert.equal(finalCacheControl(DYNAMIC, 304, DYNAMIC), undefined);
assert.equal(finalCacheControl(null, 200, "public, max-age=31536000, immutable"), undefined);
// A redirect never inherits our public value; Next's own redirect headers are left alone.
assert.equal(finalCacheControl(DYNAMIC, 308, DYNAMIC), PRIVATE);
assert.equal(finalCacheControl(DYNAMIC, 308, "something-next-set"), undefined);
assert.equal(finalCacheControl(null, 308, undefined), undefined);

// Every public value keeps browsers revalidating and only lets the CDN hold copies.
for (const value of [STATIC_PAGE, DYNAMIC]) assert.match(value, /^public, max-age=0, s-maxage=\d+/);
assert.match(PRIVATE, /private/);
assert.match(PRIVATE, /no-store/);

console.log("cache policy: prerendered, server-rendered, owner, write, authenticated and error responses passed");
