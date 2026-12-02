import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

// Shared 404 for missing posts, projects and any unknown route
// (getServerSideProps `notFound: true` renders this page).
export default function NotFoundPage() {
  const router = useRouter();
  // Same labels the old per-page screens used. This page is prerendered, so
  // the visitor's path is only known after mount; a blank placeholder keeps
  // server and client HTML identical and avoids a wrong label flashing.
  const [label, setLabel] = useState("\u00a0");
  useEffect(() => {
    const path = window.location.pathname;
    setLabel(
      path.startsWith("/blog/")
        ? "Post not found"
        : path.startsWith("/work/")
          ? "Project not found"
          : "Page not found",
    );
  }, []);
  const goBack = () => {
    // A direct visit has no in-site history to return to.
    if (window.history.length > 1) router.back();
    else router.push("/portfolio");
  };

  return (
    <>
      <Head>
        <title>Not found – From Royce</title>
        <meta name="robots" content="noindex" />
      </Head>
      <div className="min-h-[100svh] bg-[#f0ebe5] font-anonymous relative flex flex-col justify-center items-center overflow-hidden xl:px-24 px-8">
        <span
          aria-hidden="true"
          className="font-cylburn absolute select-none pointer-events-none text-black/[0.04]"
          style={{ fontSize: "clamp(12rem, 40vw, 52rem)", lineHeight: 1 }}
        >
          404
        </span>
        <div className="relative z-10 flex flex-col items-center gap-4">
          <p className="font-anonymous uppercase text-[9px] tracking-[0.35em] text-black/35">
            {label}
          </p>
          <button
            onClick={goBack}
            className="font-anonymous uppercase text-[8px] tracking-[0.25em] px-5 py-2.5 border border-black/15 rounded-full text-black/45 hover:text-black/80 hover:border-black/30 transition-all duration-300 cursor-pointer"
          >
            Go back
          </button>
        </div>
      </div>
    </>
  );
}
