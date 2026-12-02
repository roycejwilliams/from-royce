"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useWorks, type Project } from "@/hooks/work";
import { useReveal } from "@/hooks/useReveal";
import { dropCapTightening } from "@/lib/typography";
import Breadcrumbs from "./breadcrumbs";

function WorkHeader() {
  return (
    <header className="xl:px-24 px-6 pt-16 xl:pt-24 pb-16 xl:pb-20">
      <Breadcrumbs
        items={[{ label: "Work", href: "/work" }, { label: "Catalogue" }]}
      />
      <h1 className="font-anonymous uppercase text-black/85 leading-[0.9] flex items-baseline">
        <span
          className={`font-cylburn text-[5rem] xl:text-[9rem] leading-[0.85] ${dropCapTightening("W")}`}
        >
          W
        </span>
        <span className="text-3xl xl:text-6xl tracking-[0.04em]">ork</span>
      </h1>
      <p className="font-anonymous uppercase text-[9px] xl:text-[10px] tracking-[0.25em] text-black/35 mt-6 max-w-md">
        Selected projects: engineering and design treated as one practice.
      </p>
    </header>
  );
}

function ProjectRowSkeleton() {
  return (
    <div className="w-full border-b border-black/8 py-7 animate-pulse flex items-center gap-6 xl:gap-10">
      <div className="w-[112px] xl:w-[208px] aspect-[2/1] rounded-lg bg-black/6 flex-shrink-0" />
      <div className="flex flex-col gap-3 flex-1">
        <div className="h-3 bg-black/6 rounded w-1/3" />
        <div className="h-2 bg-black/6 rounded w-2/3" />
      </div>
    </div>
  );
}

function ProjectRow({ project }: { project: Project }) {
  return (
    <Link
      href={`/work/${project.slug}`}
      className="reveal group w-full flex items-center gap-6 xl:gap-10 py-7 border-b border-black/8 hover:border-black/20 transition-colors duration-300"
    >
      <div className="hidden xl:flex flex-col items-center gap-1 w-8 flex-shrink-0">
        <span className="font-anonymous text-[7px] tracking-[0.2em] uppercase text-black/20">
          {project.index}
        </span>
      </div>

      <div className="relative w-[112px] xl:w-[208px] aspect-[2/1] rounded-lg overflow-hidden flex-shrink-0 bg-black/[0.04] ring-1 ring-black/[0.06] group-hover:ring-black/15 transition duration-500">
        <Image
          src={project.src}
          fill
          sizes="(min-width: 1280px) 208px, 112px"
          alt={project.title}
          className="object-cover saturate-0 group-hover:saturate-100 group-hover:scale-[1.03] transition duration-700"
        />
      </div>

      <div className="flex flex-col gap-2 flex-1 min-w-0">
        <h2 className="font-anonymous uppercase text-sm xl:text-base tracking-[0.06em] text-black/70 group-hover:text-black/90 transition-colors duration-200">
          {project.title}
        </h2>
        <p className="font-anonymous text-[9px] tracking-[0.1em] uppercase text-black/35 truncate">
          {project.descriptor}
        </p>
      </div>

      <span className="hidden xl:block font-anonymous text-[8px] tracking-[0.2em] uppercase text-black/25 flex-shrink-0">
        {project.year}
      </span>

      <ArrowUpRight
        size={14}
        className="text-black/20 group-hover:text-black/60 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 flex-shrink-0"
      />
    </Link>
  );
}

// projects comes from getStaticProps; null means the build-time fetch failed, so
// show the skeleton and load on the client instead of a misleading empty state.
function WorkCatalogue({ projects }: { projects: Project[] | null }) {
  const fallback = useWorks(projects === null);
  const data = projects ?? fallback.data;
  const isPending = projects === null && fallback.isPending;
  const isError = projects === null && fallback.isError;
  useReveal([data]);

  return (
    <section className="w-full">
      <WorkHeader />

      <div className="xl:px-24 px-6 pb-16 flex flex-col">
        {isError && (
          <p className="font-anonymous text-[8px] tracking-[0.3em] uppercase text-black/30 text-center py-12">
            Failed to load projects.
          </p>
        )}
        {isPending && !isError && (
          <>
            <ProjectRowSkeleton />
            <ProjectRowSkeleton />
            <ProjectRowSkeleton />
          </>
        )}
        {!isPending && !isError && data?.length === 0 && (
          <p className="font-anonymous text-[10px] tracking-[0.2em] uppercase text-black/60 text-center py-12">
            No projects published yet.
          </p>
        )}
        {data?.map((project) => (
          <ProjectRow key={project.slug} project={project} />
        ))}
      </div>
    </section>
  );
}

export default WorkCatalogue;
