// Write functions for the signed-in admin pages (/post, /work/new) only.
// Kept apart from the public read modules so public pages never pull in Firebase.
import { auth } from "../../firebase";
import { BASE_URL, formatPost } from "./api";
import { formatProject } from "./project-format";
import type { BlogPost } from "@/types";
import type { Project } from "./projects";

async function idToken() {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error("Sign in required");
  return token;
}

export async function createPost(data: {
  title: string;
  content: string;
  image: string | null;
}): Promise<BlogPost> {
  const token = await idToken();
  const res = await fetch(`${BASE_URL}/api/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to create post");
  return formatPost(await res.json());
}

// Every essay, private ones included (the public list leaves those out).
export async function getAllPostsAsOwner(): Promise<BlogPost[]> {
  const token = await idToken();
  const res = await fetch(`${BASE_URL}/api/posts`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to load essays");
  const data = await res.json();
  return (data.post as Record<string, unknown>[]).map(formatPost);
}

export async function setPostPrivate(input: { id: number; isPrivate: boolean }) {
  const token = await idToken();
  const res = await fetch(`${BASE_URL}/api/posts/${input.id}/visibility`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ isPrivate: input.isPrivate }),
  });
  if (!res.ok) throw new Error("Failed to change visibility");
  return res.json() as Promise<{ post_id: number; is_private: boolean }>;
}

export async function createWork(data: {
  title: string;
  descriptor: string;
  role: string;
  tags: string[];
  year: string;
  src: string;
  liveUrl?: string | null;
  stack?: string | null;
  status?: string | null;
}): Promise<Project> {
  const token = await idToken();
  const res = await fetch(`${BASE_URL}/api/work`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to create project");
  const raw = await res.json();
  return formatProject(raw, 0);
}
