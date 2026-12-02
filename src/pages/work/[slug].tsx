import Head from "next/head";
import ProjectDetail from "../../components/projectDetail";
import type { GetStaticPaths, GetStaticProps } from "next";
import type { Project } from "../../lib/projects";
import { loadWorkDetail } from "../../lib/server/detail-data";
import { LIST_REVALIDATE_SECONDS } from "../../lib/server/list-data";
import { getAdjacentWork, getOtherWork } from "../../lib/work";

type Props = { project: Project; projects: Project[] };

// Generated on first request, then cached and revalidated like /work. Being
// static is what lets router.prefetch() fetch the next project's data ahead of
// a slide, so the route change never waits on the server.
export const getStaticPaths: GetStaticPaths = async () => ({
  paths: [],
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const slug = typeof params?.slug === "string" ? params.slug : "";
  // A failed API call throws: on revalidation Next keeps serving the last good
  // page; a first-ever request for the slug gets an uncached error response.
  const data = await loadWorkDetail(slug);
  // Revalidated too, so a project published later stops 404ing within minutes.
  if (!data) return { notFound: true, revalidate: LIST_REVALIDATE_SECONDS };
  return { props: data, revalidate: LIST_REVALIDATE_SECONDS };
};

export default function WorkDetailPage({ project, projects }: Props) {
  const slug = project.slug;
  const next = getAdjacentWork(projects, slug);
  const others = getOtherWork(projects, slug, 4);
  if (!next) return null;

  return (
    <>
      <noscript><style>{`.route-transition, .show { opacity: 1 !important; transform: none !important; }`}</style></noscript>
      <Head>
        <title>{`${project.title} – Work – From Royce`}</title>
        <meta name="description" content={project.descriptor} />
        <meta property="og:title" content={`${project.title} – From Royce`} />
        <meta property="og:description" content={project.descriptor} />
        <meta property="og:image" content="https://from-royce.com/social-preview.png" />
        <meta
          property="og:url"
          content={`https://from-royce.com/work/${project.slug}`}
        />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${project.title} – From Royce`} />
        <meta name="twitter:description" content={project.descriptor} />
        <meta name="twitter:image" content="https://from-royce.com/social-preview.png" />
      </Head>
      <ProjectDetail key={project.slug} project={project} next={next} others={others} />
    </>
  );
}
