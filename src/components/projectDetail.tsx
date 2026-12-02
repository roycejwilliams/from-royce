"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bookmark } from "lucide-react";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import Breadcrumbs from "./breadcrumbs";
import SitePreview, { POSTER_SIZES, STAGE_ASPECT } from "./sitePreview";
import type { Project } from "@/lib/projects";
import { hasRealAddress, hostOf } from "@/lib/site-url";
import { useReducedMotion } from "@/hooks/useReducedMotion";

// Slide-to-next: how far (px) a horizontal swipe must travel to commit, and
// how long the leave animation runs before the route changes.
const COMMIT_DISTANCE = 140;
const LEAVE_MS = 560;
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
// Trackpads keep sending wheel events (momentum) after a swipe ends; a new
// gesture only counts after this much quiet.
const WHEEL_QUIET_MS = 260;
// Arrival: the sidebar eases in (title, then text, then details), the preview
// panel's frame fades in around the poster the card landed as, and the new
// peek slides in.
const ENTER_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const ENTER_STAGGER_MS = 70;
const ENTER_MS = 600;
const HANDOFF_MS = 320;
// The preview stage's corner radius (rounded-lg), which the flying image takes on.
const STAGE_RADIUS = 8;

// Set just before a slide navigation so the arriving page (a fresh mount,
// keyed by slug) knows to enter from the slide instead of appearing cold.
let arrivingBySlide = false;
// Set with every slide navigation, animated or not: the arriving page starts
// with wheel input held until the stream that committed the slide goes quiet.
let wheelHeld = false;
// Time of the last wheel event on any project page. Module-level so a momentum
// stream that started on the previous page is still recognised after arrival.
let lastWheelAt = -Infinity;

// Sidebar entrance for one element: offset until `phase` leaves "start", then
// eased to rest after `delay`.
function enterStyle(
  phase: "start" | "run",
  delay: number,
): React.CSSProperties {
  return phase === "start"
    ? { transform: "translateX(4%)", opacity: 0, transition: "none" }
    : {
        transform: "none",
        opacity: 1,
        transition: `transform ${ENTER_MS}ms ${ENTER_EASE} ${delay}ms, opacity ${ENTER_MS - 100}ms ${ENTER_EASE} ${delay}ms`,
      };
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-4 py-4 border-b border-black/10 font-anonymous">
      <dt className="text-[8px] tracking-[0.3em] uppercase text-black/30 pt-0.5">
        {label}
      </dt>
      <dd className="flex flex-col gap-1 text-[10px] tracking-[0.05em] leading-relaxed text-black/60">
        {children}
      </dd>
    </div>
  );
}

// Small browser-framed card of the next project, peeking in from the
// viewport edge on desktop (the minimal.gallery mechanic this page is based on).
// Its image has the preview stage's aspect and srcset, so in flight the frame
// fades away and the image lands as exactly the poster the next page shows.
function NextPeek({
  project,
  imageRef,
  flyingScale,
}: {
  project: Project;
  imageRef?: React.Ref<HTMLDivElement>;
  flyingScale?: number;
}) {
  const flying = !!flyingScale;
  const fade = `${LEAVE_MS}ms ${EASE}`;
  const radius = flying ? `${STAGE_RADIUS / flyingScale}px` : undefined;
  return (
    <div
      className="w-full rounded-xl overflow-hidden border border-black/10 bg-white"
      style={{
        borderColor: flying ? "transparent" : undefined,
        backgroundColor: flying ? "transparent" : undefined,
        borderRadius: radius,
        transition: `border-color ${fade}, background-color ${fade}, border-radius ${fade}`,
      }}
    >
      <div
        className="flex items-center gap-2 px-3 py-2 border-b border-black/8 bg-[#f0ebe5]"
        style={{ opacity: flying ? 0 : 1, transition: `opacity ${fade}` }}
      >
        <div className="flex gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-black/15" />
          <span className="w-1.5 h-1.5 rounded-full bg-black/15" />
          <span className="w-1.5 h-1.5 rounded-full bg-black/15" />
        </div>
        <span className="flex-1 text-center font-anonymous text-[6px] tracking-[0.2em] uppercase text-black/30 truncate">
          {hasRealAddress(project.liveUrl)
            ? hostOf(project.liveUrl)
            : project.title}
        </span>
      </div>
      <div
        ref={imageRef}
        className="relative w-full overflow-hidden"
        style={{
          aspectRatio: String(STAGE_ASPECT),
          borderRadius: radius,
          transition: `border-radius ${fade}`,
        }}
      >
        <Image
          src={project.src}
          alt=""
          fill
          sizes={POSTER_SIZES}
          className="object-cover"
        />
      </div>
    </div>
  );
}

function ProjectDetail({
  project,
  next,
  others,
}: {
  project: Project;
  next?: Project;
  others: Project[];
}) {
  // With a single project the "next" one is the page itself, so skip it.
  const hasNext = !!next && next.slug !== project.slug;
  const router = useRouter();
  const reduced = useReducedMotion();
  const pageRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  // drag: live offset (px, <= 0) while the visitor swipes; leaving: committed.
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [peekTarget, setPeekTarget] = useState({ x: 0, y: 0, scale: 0 });
  const previewRef = useRef<HTMLDivElement>(null);
  const peekRef = useRef<HTMLAnchorElement>(null);
  const peekImageRef = useRef<HTMLDivElement>(null);
  // Arriving from a slide: "start" paints the entrance's first frame (the
  // previous page's last frame: only the poster the card landed as), "run"
  // eases everything to rest, "done" hands styling back to the drag/leave
  // styles.
  const [phase, setPhase] = useState<"start" | "run" | "done">(() =>
    arrivingBySlide && !reduced ? "start" : "done",
  );
  const entering = phase !== "done";
  // Wheel input stays ignored until the stream that committed the slide has
  // gone quiet, even when that momentum carries on across the navigation.
  const wheelBlocked = useRef(wheelHeld);
  const nextHref = hasNext ? `/work/${next.slug}` : null;
  const leavingRef = useRef(false);
  leavingRef.current = leaving;
  const dragRef = useRef(0);
  dragRef.current = drag;

  useEffect(() => {
    if (nextHref) router.prefetch(nextHref);
  }, [nextHref, router]);

  useEffect(() => {
    wheelHeld = false;
    if (!arrivingBySlide) return;
    arrivingBySlide = false;
    let second = 0;
    let settle = 0;
    // Two frames: the start state has painted before the transition begins.
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        setPhase("run");
        settle = window.setTimeout(
          () => setPhase("done"),
          ENTER_MS + ENTER_STAGGER_MS * 2 + 50,
        );
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      window.clearTimeout(settle);
    };
  }, []);

  const goNext = useCallback(() => {
    if (!nextHref || leaving) return;
    if (reduced) {
      // No animation, but the swipe's momentum must not carry on to the
      // next page and slide it too.
      wheelBlocked.current = true;
      wheelHeld = true;
      router.push(nextHref);
      return;
    }
    // Fly the peek card so its image lands exactly on the preview's stage
    // (where the next page draws the same poster), while its frame fades.
    const stage = previewRef.current
      ?.querySelector("img")
      ?.parentElement?.getBoundingClientRect();
    const peek = peekRef.current?.getBoundingClientRect();
    const image = peekImageRef.current?.getBoundingClientRect();
    if (stage && peek && image && peek.width > 0) {
      const scale = stage.width / image.width;
      // Measured rects include the live drag offset (x1 on the panel, x1.8 on
      // the peek). Land on the panel's resting spot, where the next page's
      // stage will be, not where the dragged panel happens to be now.
      const drag = dragRef.current;
      setPeekTarget({
        x:
          stage.left -
          drag -
          (peek.left - drag * 1.8) -
          (image.left - peek.left) * scale,
        y: stage.top - peek.top - (image.top - peek.top) * scale,
        scale,
      });
    }
    wheelBlocked.current = true;
    setDragging(false);
    setLeaving(true);
    window.setTimeout(() => {
      arrivingBySlide = true;
      wheelHeld = true;
      router.push(nextHref);
    }, LEAVE_MS);
  }, [nextHref, leaving, reduced, router]);

  // Horizontal trackpad swipe (wheel deltaX) and touch swipe toward the peek.
  useEffect(() => {
    const el = pageRef.current;
    if (!el || !nextHref) return;
    let travelled = 0;
    let idle: number | undefined;
    let start: { x: number; y: number } | null = null;
    let horizontal = false;

    const settle = () => {
      travelled = 0;
      setDragging(false);
      setDrag(0);
    };
    const onWheel = (event: WheelEvent) => {
      const now = performance.now();
      const gap = now - lastWheelAt;
      lastWheelAt = now;
      if (wheelBlocked.current) {
        // Still the stream that committed the last slide: ignore it. The
        // first event after a real pause starts a fresh gesture.
        if (leavingRef.current || gap < WHEEL_QUIET_MS) return;
        wheelBlocked.current = false;
      }
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      travelled = Math.max(0, travelled + event.deltaX);
      setDragging(true);
      setDrag(-Math.min(travelled, COMMIT_DISTANCE) * 0.6);
      window.clearTimeout(idle);
      if (travelled >= COMMIT_DISTANCE) {
        travelled = 0;
        goNext();
        return;
      }
      idle = window.setTimeout(settle, 140);
    };
    const onTouchStart = (event: TouchEvent) => {
      if (leavingRef.current) return;
      const t = event.touches[0];
      start = { x: t.clientX, y: t.clientY };
      horizontal = false;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!start) return;
      const t = event.touches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (!horizontal && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy))
        horizontal = true;
      if (!horizontal) return;
      setDragging(true);
      setDrag(Math.min(0, dx) * 0.6);
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.x;
      start = null;
      if (horizontal && dx <= -COMMIT_DISTANCE * 0.6) goNext();
      else settle();
    };

    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("touchend", onTouchEnd);
    // Stop the browser's own back/forward swipe from taking the gesture.
    const root = document.documentElement;
    const previous = root.style.overscrollBehaviorX;
    root.style.overscrollBehaviorX = "none";
    return () => {
      window.clearTimeout(idle);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      root.style.overscrollBehaviorX = previous;
    };
  }, [nextHref, goNext]);

  const progress = Math.min(1, -drag / (COMMIT_DISTANCE * 0.6));
  const enterPhase = phase === "start" ? "start" : "run";
  const contentStyle: React.CSSProperties = leaving
    ? {
        transform: "translateX(-6%)",
        opacity: 0,
        transition: `transform ${LEAVE_MS}ms ${EASE}, opacity ${LEAVE_MS * 0.8}ms ${EASE}`,
      }
    : {
        transform: `translateX(${drag}px)`,
        opacity: 1 - progress * 0.25,
        transition: dragging
          ? "none"
          : `transform 400ms ${EASE}, opacity 400ms ${EASE}`,
      };
  const peekStyle: React.CSSProperties = entering
    ? phase === "start"
      ? { transform: "translateX(48px)", opacity: 0, transition: "none" }
      : {
          transform: "translateX(0px)",
          opacity: 0.5,
          transition: `transform ${ENTER_MS + 200}ms ${ENTER_EASE} ${HANDOFF_MS}ms, opacity ${ENTER_MS}ms ${ENTER_EASE} ${HANDOFF_MS}ms`,
        }
    : leaving
      ? {
          // Unmeasured (no stage to land on): stay put and just fade with the page.
          transform: peekTarget.scale
            ? `translate(${peekTarget.x}px, ${peekTarget.y}px) scale(${peekTarget.scale})`
            : "none",
          opacity: 1,
          transition: `transform ${LEAVE_MS}ms ${EASE}, opacity ${LEAVE_MS}ms ${EASE}`,
        }
      : {
          transform: `translateX(${drag * 1.8}px)`,
          opacity: 0.5 + progress * 0.5,
          transition: dragging
            ? "none"
            : `transform 400ms ${EASE}, opacity 300ms ease`,
        };
  const onNextClick = (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0)
      return;
    event.preventDefault();
    goNext();
  };

  return (
    <div
      ref={pageRef}
      className="min-h-[100svh] bg-[#f0ebe5] text-black/85 overflow-x-hidden"
    >
      {/* Breadcrumbs + page actions */}
      <div className="xl:px-24 px-6 pt-8">
        <Breadcrumbs
          items={[
            { label: "Work", href: "/work" },
            { label: "Catalogue", href: "/work" },
            { label: project.title },
          ]}
          actions={
            <>
              <button
                type="button"
                aria-label="Save project"
                className="w-8 h-8 rounded-full border border-black/15 flex items-center justify-center text-black/40 hover:text-black/80 hover:border-black/30 transition-colors"
              >
                <Bookmark size={13} />
              </button>
              {hasRealAddress(project.liveUrl) && (
                <Link
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${hostOf(project.liveUrl)}`}
                  className="w-8 h-8 rounded-full border border-black/15 flex items-center justify-center text-black/40 hover:text-black/80 hover:border-black/30 transition-colors"
                >
                  <ArrowUpRight size={13} />
                </Link>
              )}
            </>
          }
        />
      </div>

      <div className="xl:px-24 px-6 flex flex-col xl:flex-row gap-10 xl:gap-14">
        {/* Sidebar */}
        {/* Below xl the aside dissolves (`contents`) so the preview can sit between
            the title block and the detail rows. */}
        <aside className="contents xl:flex xl:w-64 xl:flex-shrink-0 xl:flex-col xl:gap-10">
          <div
            className="order-1 flex flex-col items-start gap-6"
            style={entering ? undefined : contentStyle}
          >
            <div className="flex flex-col gap-3">
              {/* Same letterform pairing as the nav: Cylburn initial, mono rest. */}
              <h1
                className="flex items-baseline leading-none"
                style={entering ? enterStyle(enterPhase, 0) : undefined}
              >
                <span className="font-cylburn text-6xl leading-[0.8] text-black/90">
                  {project.title[0]}
                </span>
                <span className="font-anonymous uppercase text-xl tracking-[0.12em] text-black/85">
                  {project.title.slice(1)}
                </span>
              </h1>
              {project.descriptor && (
                <p
                  className="font-anonymous uppercase text-[10px] leading-[2] tracking-[0.06em] text-black/50 max-w-[16rem]"
                  style={
                    entering
                      ? enterStyle(enterPhase, ENTER_STAGGER_MS)
                      : undefined
                  }
                >
                  {project.descriptor}
                </p>
              )}
            </div>
            {hasRealAddress(project.liveUrl) && (
              <Link
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 font-anonymous text-[9px] tracking-[0.2em] uppercase text-black/50 border border-black/15 rounded-full px-4 py-2.5 hover:text-black/85 hover:border-black/30 transition-colors"
                style={
                  entering
                    ? enterStyle(enterPhase, ENTER_STAGGER_MS)
                    : undefined
                }
              >
                {hostOf(project.liveUrl)}
                <ArrowUpRight size={11} />
              </Link>
            )}
          </div>

          <dl
            className="order-3 border-t border-black/10"
            style={
              entering
                ? enterStyle(enterPhase, ENTER_STAGGER_MS * 2)
                : contentStyle
            }
          >
            {project.tags.length > 0 && (
              <Row label="Type">
                {project.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </Row>
            )}
            <Row label="Credits">
              <span>{project.role}</span>
              {project.stack && (
                <span className="text-black/40">{project.stack}</span>
              )}
            </Row>
            {project.status && (
              <Row label="Status">
                <span>{project.status}</span>
              </Row>
            )}
            <Row label="Published">
              <span>{project.published || project.year}</span>
            </Row>
          </dl>
        </aside>

        {/* Live preview panel, with the next project peeking in at the edge */}
        <div ref={columnRef} className="order-2 flex-1 min-w-0 relative">
          <div
            ref={previewRef}
            className={hasNext ? "xl:w-[calc(100%-7rem)]" : "w-full"}
            style={contentStyle}
          >
            <SitePreview
              project={project}
              frame={
                entering
                  ? { shown: phase === "run", ms: HANDOFF_MS }
                  : undefined
              }
            />
          </div>
          {hasNext && (
            <Link
              ref={peekRef}
              href={`/work/${next.slug}`}
              onClick={onNextClick}
              aria-label={`View next project: ${next.title}`}
              className="hidden xl:block absolute left-[calc(100%-5rem)] top-16 w-64 origin-top-left will-change-transform"
              style={peekStyle}
            >
              <NextPeek
                project={next}
                imageRef={peekImageRef}
                flyingScale={leaving ? peekTarget.scale : undefined}
              />
            </Link>
          )}
        </div>
      </div>

      {/* Mobile-only next-project link (the edge peek is desktop-only) */}
      {hasNext && (
        <div className="xl:hidden px-6 pt-10">
          <Link
            href={`/work/${next.slug}`}
            onClick={onNextClick}
            className="font-anonymous text-[9px] tracking-[0.25em] uppercase text-black/40 hover:text-black/70 transition-colors"
          >
            Next project: {next.title} →
          </Link>
        </div>
      )}

      {/* More work */}
      {others.length > 0 && (
        <section className="mt-20 border-t border-black/10 xl:px-24 px-6 py-16">
          <h2 className="font-anonymous text-[8px] tracking-[0.3em] uppercase text-black/30 mb-8">
            More work
          </h2>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-6">
            {others.map((p) => (
              <Link
                key={p.slug}
                href={`/work/${p.slug}`}
                className="group flex flex-col gap-3"
              >
                <div className="relative w-full aspect-[2/1] rounded-lg overflow-hidden bg-black/[0.05]">
                  <Image
                    src={p.src}
                    alt={p.title}
                    fill
                    sizes="(min-width: 1280px) 20vw, 45vw"
                    className="object-cover saturate-0 group-hover:saturate-100 transition duration-500"
                  />
                </div>
                <span className="font-anonymous text-[9px] tracking-[0.15em] uppercase text-black/50 group-hover:text-black/85 transition-colors">
                  {p.title}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div
        className={`xl:px-24 px-6 pb-12 ${others.length > 0 ? "" : "pt-20"}`}
      >
        <Link
          href="/work"
          className="font-anonymous text-[8px] tracking-[0.25em] uppercase text-black/25 hover:text-black/60 transition-colors"
        >
          ← Back to catalogue
        </Link>
      </div>
    </div>
  );
}

export default ProjectDetail;
