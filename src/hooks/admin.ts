// Mutations for the signed-in admin pages (/post, /work/new) only.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createPost, createWork, getAllPostsAsOwner, setPostPrivate } from "@/lib/admin";

export const useCreatePost = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createPost,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["posts"] });
      qc.invalidateQueries({ queryKey: ["owner-posts"] });
    },
  });
};

export const useOwnerPosts = () =>
  useQuery({ queryKey: ["owner-posts"], queryFn: getAllPostsAsOwner });

export const useSetPostPrivate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: setPostPrivate,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["owner-posts"] });
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
  });
};

export const useCreateWork = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createWork,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["work"] }),
  });
};
