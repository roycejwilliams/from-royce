import { format, parseISO } from "date-fns";
import type { BlogPost } from "@/types";

// Fallback only: the server stores the real slug (post.slug and project.slug are
// NOT NULL). Mirrors slugForNewRecord in functions/src/lib/slug.js (toSlug, then
// capSlug at 255 code points) so a fallback link matches the stored slug.
// tests/slug-parity.cjs runs both over the same inputs.
const SLUG_MAX_LENGTH = 255;

export function toSlug(title: string): string {
  const slug = String(title ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return Array.from(slug).slice(0, SLUG_MAX_LENGTH).join("").replace(/-+$/, "");
}

export function formatPost(p: Record<string, unknown>): BlogPost {
  const post = p as BlogPost;
  return {
    ...post,
    formatted_date: post.post_date
      ? format(parseISO(post.post_date.slice(0, 10)), "MM/dd/yy")
      : "-",
    formatted_time: post.post_time
      ? format(parseISO(`1970-01-01T${post.post_time}`), "hh:mm a")
      : "-",
    slug: (post.slug as string) || toSlug(post.post_title),
  };
}
