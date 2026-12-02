import Head from "next/head";
import Post from "../../components/post";
import type { GetStaticProps } from "next";
import { dropCapTightening } from "@/lib/typography";
import type { BlogPost } from "../../types";
import { loadPostList, LIST_REVALIDATE_SECONDS, LIST_RETRY_SECONDS } from "../../lib/server/list-data";

type Props = { posts: BlogPost[] | null };

export const getStaticProps: GetStaticProps<Props> = async () => {
  try {
    return { props: { posts: await loadPostList() }, revalidate: LIST_REVALIDATE_SECONDS };
  } catch (error) {
    // API unreachable (e.g. at build time): ship the page anyway, let the client
    // load the list, and try regenerating again soon.
    console.warn("post list: falling back to client fetch", error);
    return { props: { posts: null }, revalidate: LIST_RETRY_SECONDS };
  }
};

function Blog({ posts }: Props) {
  return (
    <>
      <Head>
        <title>Ethos – From Royce</title>
        <meta
          name="description"
          content="Frames of mind. Essays and thoughts by Royce Williams."
        />
        <meta property="og:title" content="Ethos – From Royce" />
        <meta
          property="og:description"
          content="Frames of mind. Essays and thoughts by Royce Williams."
        />
        <meta property="og:image" content="https://from-royce.com/social-preview.png" />
        <meta property="og:url" content="https://from-royce.com/blog" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Ethos – From Royce" />
        <meta
          name="twitter:description"
          content="Frames of mind. Essays and thoughts by Royce Williams."
        />
        <meta name="twitter:image" content="https://from-royce.com/social-preview.png" />
      </Head>
      <div className="w-full bg-[#f0ebe5] min-h-[100svh] overflow-x-hidden">
        <section aria-labelledby="posts-heading">
          <header className="xl:px-24 px-6 pt-16 xl:pt-24 flex flex-col">
            {/* Same distance to the title as the shared breadcrumbs. */}
            <div className="flex items-center gap-3 mb-16 xl:mb-24">
              <div className="w-4 h-px bg-black/20" />
              <span className="font-anonymous text-[8px] tracking-[0.35em] uppercase text-black/30">
                Essays &amp; thoughts
              </span>
            </div>
            <h2
              id="posts-heading"
              className="font-anonymous uppercase text-black/85 leading-[0.9] flex items-baseline"
            >
              <span
                className={`font-cylburn text-[5rem] xl:text-[9rem] leading-[0.85] ${dropCapTightening("E")}`}
              >
                E
              </span>
              <span className="text-3xl xl:text-6xl tracking-[0.04em]">thos</span>
            </h2>
          </header>
          <Post posts={posts} />
        </section>
      </div>
    </>
  );
}

export default Blog;
