const { randomUUID } = require("node:crypto");

// Slug columns: project.slug is VARCHAR(255), post.slug is VARCHAR(500).
// New slugs are capped at the smaller limit so one cap is safe for both tables.
const SLUG_MAX_LENGTH = 255;
const UUID_SUFFIX_LENGTH = 37; // "-" + 36-character UUID

// Keep in sync with src/lib/post-format.ts (tests/slug-parity.cjs checks both).
// \p{M} keeps combining marks so Devanagari, Bengali, Thai etc. stay readable.
function toSlug(title) {
  return String(title ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Cut to at most maxLength characters (code points, as Postgres VARCHAR counts
// them, so a surrogate pair is never split) and drop any hyphen left at the end.
function capSlug(slug, maxLength = SLUG_MAX_LENGTH) {
  return Array.from(slug).slice(0, maxLength).join("").replace(/-+$/, "");
}

function validateTitle(title, maxLength = 500) {
  if (typeof title !== "string" || !title.trim() || title.length > maxLength || !toSlug(title)) {
    throw Object.assign(new Error(`A title with letters or numbers, at most ${maxLength} characters, is required`), { status: 400 });
  }
  return title;
}

function slugForNewRecord(title, collision = false, maxLength = SLUG_MAX_LENGTH) {
  validateTitle(title);
  const base = toSlug(title);
  if (!base) throw Object.assign(new Error("A title with letters or numbers is required"), { status: 400 });
  return collision
    ? `${capSlug(base, maxLength - UUID_SUFFIX_LENGTH)}-${randomUUID()}`
    : capSlug(base, maxLength);
}

async function insertWithStableSlug(title, insert, maxLength = SLUG_MAX_LENGTH) {
  try { return await insert(slugForNewRecord(title, false, maxLength)); }
  catch (error) {
    if (error.code !== "23505") throw error;
    return insert(slugForNewRecord(title, true, maxLength));
  }
}

module.exports = { SLUG_MAX_LENGTH, toSlug, capSlug, validateTitle, slugForNewRecord, insertWithStableSlug };
