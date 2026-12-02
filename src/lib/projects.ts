export type Project = {
  index: string;
  slug: string;
  title: string;
  descriptor: string;
  role: string;
  tags: string[];
  year: string;
  src: string;
  liveUrl?: string | null;
  stack?: string | null;
  status?: string | null;
  // Full publish date, e.g. "December 2, 2026"; null when unknown.
  published?: string | null;
};
