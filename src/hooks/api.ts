import { useQuery } from "@tanstack/react-query";
import { getAllPosts, getPost } from "@/lib/api";
import type { BlogPost } from "@/types";

export type { BlogPost };

// The /blog page is statically generated with its rows; this client fetch only
// runs when that build-time fetch failed (enabled = false otherwise).
export const usePosts = (enabled = true) =>
  useQuery({
    queryKey: ["posts"],
    queryFn: getAllPosts,
    enabled,
  });

export const usePost = (slug: string) =>
  useQuery({
    queryKey: ["post", slug],
    queryFn: () => getPost(slug),
    enabled: !!slug,
  });

export { getAllPosts };
