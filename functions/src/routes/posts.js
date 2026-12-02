const express = require("express");
const router = express.Router();
const pool = require("../db/db");
const { insertWithStableSlug, validateTitle } = require("../lib/slug");
const { isOwner } = require("../middleware/requireOwner");

router.post("/", async (req, res) => {
  try {
    const { title, content, image } = req.body;
    validateTitle(title, 500);
    const newPost = await insertWithStableSlug(title, (slug) => pool.query(
      "INSERT INTO post (post_title, post_content, post_image, slug) VALUES($1, $2, $3, $4) RETURNING *",
      [title, content, image || null, slug]
    ));
    res.json(newPost.rows[0]);
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ message: err.message });
    if (err.code === "23505") return res.status(409).json({ message: "Post URL already exists" });
    console.error("POST /api/posts error:", err);
    res.status(500).send("Server error");
  }
});

router.get("/", async (req, res) => {
  try {
    // Private essays are listed only for the signed-in owner.
    const owner = await isOwner(req);
    const result = await pool.query(
      `SELECT post_id, post_title, LEFT(post_content, 300) AS post_content,
              post_image, post_date, post_time, slug, is_private
       FROM post ${owner ? "" : "WHERE is_private = false"}
       ORDER BY post_date DESC, post_time DESC`
    );
    res.json({
      totalPost: result.rows.length,
      currentPage: 1,
      totalPages: 1,
      post: result.rows,
    });
  } catch (err) {
    console.error("GET /api/posts error:", err);
    res.status(500).send("Server error");
  }
});

// Slug lookup: must come before /:id to avoid ambiguity
router.get("/slug/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    const result = await pool.query(
      "SELECT * FROM post WHERE slug = $1 LIMIT 1",
      [slug]
    );
    const row = result.rows[0];
    // A private essay looks exactly like a missing one to everyone but the owner.
    if (!row || (row.is_private && !(await isOwner(req)))) {
      return res.status(404).json({ message: "Post not found" });
    }
    res.json(row);
  } catch (err) {
    console.error("GET /api/posts/slug/:slug error:", err);
    res.status(500).send("Server error");
  }
});

router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const post = await pool.query("SELECT * FROM post WHERE post_id = $1", [id]);
    const row = post.rows[0];
    if (!row || (row.is_private && !(await isOwner(req)))) {
      return res.status(404).json({ message: "Post not found" });
    }
    res.json(row);
  } catch (err) {
    console.error("GET /api/posts/:id error:", err);
    res.status(500).send("Server error");
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, image } = req.body;
    validateTitle(title, 500);
    await pool.query(
      "UPDATE post SET post_title = $1, post_content = $2, post_image = $3 WHERE post_id = $4",
      [title, content, image || null, id]
    );
    res.json("Post updated");
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ message: err.message });
    console.error("PUT /api/posts/:id error:", err);
    res.status(500).send("Server error");
  }
});

// Owner only (index.js gates every write method on this router).
router.patch("/:id/visibility", async (req, res) => {
  try {
    const { id } = req.params;
    const { isPrivate } = req.body || {};
    if (typeof isPrivate !== "boolean") {
      return res.status(400).json({ message: "isPrivate must be true or false" });
    }
    const result = await pool.query(
      "UPDATE post SET is_private = $1 WHERE post_id = $2 RETURNING post_id, is_private",
      [isPrivate, id]
    );
    if (!result.rows[0]) return res.status(404).json({ message: "Post not found" });
    res.json(result.rows[0]);
  } catch (err) {
    console.error("PATCH /api/posts/:id/visibility error:", err);
    res.status(500).send("Server error");
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM post WHERE post_id = $1", [id]);
    res.json("Post deleted");
  } catch (err) {
    console.error("DELETE /api/posts/:id error:", err);
    res.status(500).send("Server error");
  }
});

module.exports = router;
