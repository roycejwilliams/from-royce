import { formatPost } from "../post-format";
import { formatProject } from "../project-format";

// Fixed first-party origin, never a request Host or forwarded-host header.
// Calling the public read-only API keeps database credentials out of page props.
// DETAIL_API_ORIGIN overrides. Otherwise production is used only inside the
// deployed function (Cloud Run sets K_SERVICE; the emulator also sets
// FUNCTIONS_EMULATOR), and every local run reads the local Express API.
const PRODUCTION_API_ORIGIN = "https://nextapp-gzf6b33bla-uc.a.run.app";
const LOCAL_API_ORIGIN = "http://localhost:5002";
const deployed = Boolean(process.env.K_SERVICE) && process.env.FUNCTIONS_EMULATOR !== "true";
const API_ORIGIN = (process.env.DETAIL_API_ORIGIN || (deployed ? PRODUCTION_API_ORIGIN : LOCAL_API_ORIGIN)).replace(/\/+$/, "");
export async function fetchDetailData(path: string) {
  const response = await fetch(`${API_ORIGIN}${path}`, {
    signal: AbortSignal.timeout(10000),
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Detail API returned ${response.status}`);
  return response.json();
}
export async function loadBlogDetail(slug: string) {
  const raw = await fetchDetailData(`/api/posts/slug/${encodeURIComponent(slug)}`);
  return raw ? formatPost(raw) : null;
}
export async function loadWorkDetail(slug: string) {
  const raw = await fetchDetailData(`/api/work/slug/${encodeURIComponent(slug)}`);
  if (!raw) return null;
  const all = await fetchDetailData("/api/work");
  if (!all || !Array.isArray(all.project)) throw new Error("Invalid project list");
  const index = all.project.findIndex((p: { slug: string }) => p.slug === slug);
  // A project the list does not contain cannot be placed (no next/other work);
  // treat it as a load failure (503) rather than rendering a blank 200 page.
  if (index === -1) throw new Error("Project missing from project list");
  return { project: formatProject(raw, index), projects: all.project.map(formatProject) };
}
