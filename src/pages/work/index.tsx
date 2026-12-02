import Head from "next/head";
import WorkCatalogue from "../../components/workCatalogue";
import Footer from "../../components/footer";
import type { GetStaticProps } from "next";
import type { Project } from "../../lib/projects";
import { loadWorkList, LIST_REVALIDATE_SECONDS, LIST_RETRY_SECONDS } from "../../lib/server/list-data";

type Props = { projects: Project[] | null };

export const getStaticProps: GetStaticProps<Props> = async () => {
  try {
    return { props: { projects: await loadWorkList() }, revalidate: LIST_REVALIDATE_SECONDS };
  } catch (error) {
    // API unreachable (e.g. at build time): ship the page anyway, let the client
    // load the list, and try regenerating again soon.
    console.warn("work list: falling back to client fetch", error);
    return { props: { projects: null }, revalidate: LIST_RETRY_SECONDS };
  }
};

const Work = ({ projects }: Props) => {
  return (
    <>
      <Head>
        <title>Work – From Royce</title>
        <meta
          name="description"
          content="Selected projects by Royce Williams: engineering and design treated as one practice."
        />
        <meta property="og:title" content="Work – From Royce" />
        <meta
          property="og:description"
          content="Selected projects by Royce Williams: engineering and design treated as one practice."
        />
        <meta property="og:image" content="https://from-royce.com/social-preview.png" />
        <meta property="og:url" content="https://from-royce.com/work" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Work – From Royce" />
        <meta
          name="twitter:description"
          content="Selected projects by Royce Williams: engineering and design treated as one practice."
        />
        <meta name="twitter:image" content="https://from-royce.com/social-preview.png" />
      </Head>
      <div className="w-full bg-[#f0ebe5] overflow-x-hidden">
        <WorkCatalogue projects={projects} />
        <Footer />
      </div>
    </>
  );
};

export default Work;
