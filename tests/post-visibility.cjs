// Private essays: left out of public reads, visible to the owner, switchable.
const assert = require("node:assert");
const path = require("node:path");
const F = path.resolve(__dirname, "../functions");

const rows = [
  { post_id: 1, post_title: "Open", post_content: "a", slug: "open", is_private: false },
  { post_id: 2, post_title: "Hidden", post_content: "b", slug: "hidden", is_private: true },
];
const pool = {
  async query(sql, params = []) {
    if (/^UPDATE post SET is_private/.test(sql)) {
      const row = rows.find((r) => r.post_id === Number(params[1]));
      if (row) row.is_private = params[0];
      return { rows: row ? [{ post_id: row.post_id, is_private: row.is_private }] : [] };
    }
    if (/WHERE slug = \$1/.test(sql)) return { rows: rows.filter((r) => r.slug === params[0]) };
    if (/WHERE post_id = \$1/.test(sql)) return { rows: rows.filter((r) => r.post_id === Number(params[0])) };
    if (/WHERE is_private = false/.test(sql)) return { rows: rows.filter((r) => !r.is_private) };
    return { rows };
  },
};
const stub = (file, exports) => {
  const id = require.resolve(file);
  require.cache[id] = { id, filename: id, loaded: true, exports };
};
const owner = (req) => req.get("authorization") === "Bearer owner";
stub(F + "/src/db/db.js", pool);
stub(F + "/src/middleware/requireOwner.js", {
  isOwner: async (req) => owner(req),
  requireOwner: (req, res, next) => (owner(req) ? next() : res.status(401).json({ message: "Sign in required" })),
});
const express = require(F + "/node_modules/express");
const { requireOwner } = require(F + "/src/middleware/requireOwner.js");

(async () => {
  const app = express();
  app.use(express.json());
  // Same gate as functions/index.js.
  app.use("/api/posts", (req, res, next) =>
    ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) ? requireOwner(req, res, next) : next(),
    require(F + "/src/routes/posts"));
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api/posts`;
  const auth = { Authorization: "Bearer owner" };
  const get = async (url, headers) => { const r = await fetch(base + url, { headers }); return { status: r.status, body: await r.json() }; };
  const patch = (id, body, headers = {}) => fetch(`${base}/${id}/visibility`, {
    method: "PATCH", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  try {
    let list = await get("");
    assert.deepStrictEqual(list.body.post.map((p) => p.slug), ["open"], "public list hides private");
    assert.strictEqual(list.body.totalPost, 1);
    list = await get("", auth);
    assert.deepStrictEqual(list.body.post.map((p) => p.slug), ["open", "hidden"], "owner sees all");

    assert.strictEqual((await get("/slug/hidden")).status, 404, "private slug is not found publicly");
    assert.strictEqual((await get("/2")).status, 404, "private id is not found publicly");
    assert.strictEqual((await get("/slug/hidden", auth)).status, 200);
    assert.strictEqual((await get("/slug/open")).status, 200);

    assert.strictEqual((await patch(1, { isPrivate: true })).status, 401, "anonymous cannot switch");
    assert.strictEqual((await patch(1, { isPrivate: "yes" }, auth)).status, 400);
    assert.strictEqual((await patch(99, { isPrivate: true }, auth)).status, 404);
    assert.strictEqual((await patch(2, { isPrivate: false }, auth)).status, 200);
    assert.strictEqual((await get("/slug/hidden")).status, 200, "made public again");
    assert.strictEqual((await patch(1, { isPrivate: true }, auth)).status, 200);
    assert.strictEqual((await get("/slug/open")).status, 404);
    console.log("post visibility: ok");
  } finally { server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
