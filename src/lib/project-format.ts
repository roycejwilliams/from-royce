import type { Project } from "./projects";
import { toSlug } from "./post-format";

// Formatted in UTC so the server-rendered date and the hydrated one agree.
function formatPublished(value: unknown): string | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatProject(p: Record<string, unknown>, index: number): Project {
  return {
    index: String(index + 1).padStart(3, "0"),
    slug: (p.slug as string) || toSlug(p.title as string),
    title: p.title as string,
    descriptor: p.descriptor as string,
    role: p.role as string,
    tags: (p.tags as string[]) || [],
    year: p.year as string,
    src: p.src as string,
    liveUrl: (p.live_url as string | null) || null,
    stack: (p.stack as string | null) || null,
    status: (p.status as string | null) || null,
    published: formatPublished(p.created_at),
  };
}
