import { BASE_URL } from "./api";
import { formatProject } from "./project-format";
import type { Project } from "./projects";

export async function getAllWork(): Promise<Project[]> {
  const res = await fetch(`${BASE_URL}/api/work`);
  if (!res.ok) throw new Error(`Failed to fetch work: ${res.status}`);
  const data = await res.json();
  return (data.project as Record<string, unknown>[]).map(formatProject);
}

export async function getWork(slug: string): Promise<Project | null> {
  const all = await getAllWork();
  return all.find((p) => p.slug === slug) ?? null;
}

export function getAdjacentWork(all: Project[], slug: string): Project | null {
  const i = all.findIndex((p) => p.slug === slug);
  if (i === -1) return null;
  return all[(i + 1) % all.length];
}

export function getOtherWork(all: Project[], slug: string, count: number): Project[] {
  const i = all.findIndex((p) => p.slug === slug);
  if (i === -1) return all.slice(0, count);
  const rest = [...all.slice(i + 1), ...all.slice(0, i)];
  return rest.slice(0, count);
}

