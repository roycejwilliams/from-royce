import { useQuery } from "@tanstack/react-query";
import { getAllWork } from "@/lib/work";
import type { Project } from "@/lib/projects";

export type { Project };

// The /work page is statically generated with its rows; this client fetch only
// runs when that build-time fetch failed (enabled = false otherwise).
export const useWorks = (enabled = true) =>
  useQuery({
    queryKey: ["work"],
    queryFn: getAllWork,
    enabled,
  });
