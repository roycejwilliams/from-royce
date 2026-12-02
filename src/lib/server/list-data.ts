// Build-time / ISR loaders for the public /work and /blog lists.
// Reuses the detail loaders' API origin (fetchDetailData) instead of keeping a second copy.
import { fetchDetailData } from "./detail-data";
import { formatPost } from "../post-format";
import { formatProject } from "../project-format";
import type { BlogPost } from "@/types";
import type { Project } from "../projects";

// Regenerate at most every 5 minutes; retry sooner when the API was unreachable.
export const LIST_REVALIDATE_SECONDS = 300;
export const LIST_RETRY_SECONDS = 30;

// getStaticProps rejects undefined values; a JSON round trip drops them.
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

export async function loadWorkList(): Promise<Project[]> {
  const data = await fetchDetailData("/api/work");
  if (!data || !Array.isArray(data.project)) throw new Error("Invalid project list");
  return plain((data.project as Record<string, unknown>[]).map(formatProject));
}

export async function loadPostList(): Promise<BlogPost[]> {
  const data = await fetchDetailData("/api/posts");
  if (!data || !Array.isArray(data.post)) throw new Error("Invalid post list");
  return plain((data.post as Record<string, unknown>[]).map(formatPost));
}
