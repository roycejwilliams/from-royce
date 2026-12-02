"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import type { Project } from "@/lib/projects";
import { hasRealAddress, hostOf } from "@/lib/site-url";

// The live site is rendered at a real device viewport and scaled down to fit
// the panel, so it looks and animates exactly like the site itself.
const VIEWPORTS = {
  desktop: { width: 1440, height: 800, label: "Desktop" },
  mobile: { width: 390, height: 844, label: "Mobile" },
} as const;
type Mode = keyof typeof VIEWPORTS;

// Preview stage keeps the desktop aspect in both modes, so switching never
// shifts the page; the mobile site sits centered at full stage height.
export const STAGE_ASPECT = VIEWPORTS.desktop.width / VIEWPORTS.desktop.height;

// Shared with the next-project peek card: the same srcset means the card that
// flies onto the panel has already loaded (and decoded) the exact image the
// arriving page's poster asks for, so the poster paints on its first frame.
// On a phone the desktop site would be shrunk to a few hundred pixels wide, so
// the preview opens on the mobile site in a phone-shaped stage instead.
const PHONE_ASPECT = VIEWPORTS.mobile.width / VIEWPORTS.mobile.height;
const SMALL_SCREEN = "(max-width: 639px)";

export const POSTER_SIZES = "(min-width: 1280px) 760px, 90vw";

function isEmbeddable(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function LiveFrame({
  url,
  title,
  mode,
  poster,
  reloadKey,
  tall,
  ready,
}: {
  url: string;
  title: string;
  mode: Mode;
  poster: string;
  reloadKey: number;
  // Phone-shaped stage (small screens showing the mobile site).
  tall: boolean;
  // False until the screen size is known, so a phone never starts loading the
  // desktop site first.
  ready: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageHeight, setStageHeight] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const viewport = VIEWPORTS[mode];

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setStageHeight(entry.contentRect.height),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => setLoaded(false), [mode, reloadKey]);

  const scale = stageHeight ? stageHeight / viewport.height : 0;
  const frameWidth = viewport.width * scale;

  return (
    <div
      ref={stageRef}
      className="relative w-full flex justify-center"
      style={{ aspectRatio: String(tall ? PHONE_ASPECT : STAGE_ASPECT) }}
    >
      <div
        className={`relative h-full overflow-hidden bg-black/[0.05] ${
          mode === "mobile" ? "rounded-[22px]" : "rounded-lg"
        }`}
        style={{ width: mode === "mobile" ? frameWidth : "100%" }}
      >
        {/* Cover image until the live site has painted. */}
        <Image
          src={poster}
          alt=""
          fill
          sizes={POSTER_SIZES}
          priority
          className={`object-cover transition-opacity duration-500 ${loaded ? "opacity-0" : "opacity-100"}`}
        />
        {ready && scale > 0 && (
          <iframe
            key={`${mode}-${reloadKey}`}
            src={url}
            title={`${title} live site, ${viewport.label.toLowerCase()} view`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            onLoad={() => setLoaded(true)}
            className={`absolute top-0 left-0 border-0 origin-top-left transition-opacity duration-500 ${
              loaded ? "opacity-100" : "opacity-0"
            }`}
            style={{
              width: viewport.width,
              height: viewport.height,
              transform: `scale(${scale})`,
            }}
          />
        )}
      </div>
    </div>
  );
}

function SitePreview({
  project,
  frame,
}: {
  project: Project;
  // Arriving by slide: the browser frame (border, bar, footer) starts hidden
  // around a poster that is already in place, then fades in over `ms`.
  frame?: { shown: boolean; ms: number };
}) {
  const live = isEmbeddable(project.liveUrl) ? project.liveUrl : null;
  const [mode, setMode] = useState<Mode>("desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  // Device pixel ratio is only known in the browser; render it after mount so
  // server and client HTML match.
  const [dpr, setDpr] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [smallScreen, setSmallScreen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(SMALL_SCREEN);
    setSmallScreen(query.matches);
    if (query.matches) setMode("mobile");
    setReady(true);
    const onChange = (event: MediaQueryListEvent) => setSmallScreen(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => setDpr(Math.round(window.devicePixelRatio * 100) / 100), []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !menuRef.current?.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menuOpen]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; leave the menu open so nothing looks done.
      return;
    }
    setMenuOpen(false);
  };

  const viewport = VIEWPORTS[mode];

  const frameFade = frame ? `${frame.ms}ms ease` : undefined;
  const chromeStyle: React.CSSProperties | undefined = frame && {
    opacity: frame.shown ? 1 : 0,
    transition: frame.shown ? `opacity ${frameFade}` : "none",
  };

  const iconButton =
    "w-7 h-7 rounded-full flex items-center justify-center text-black/35 hover:text-black/80 hover:bg-black/[0.05] transition-colors";

  return (
    <div
      className="w-full rounded-2xl overflow-hidden border border-black/10 bg-white/50"
      style={
        frame && {
          borderColor: frame.shown ? undefined : "transparent",
          backgroundColor: frame.shown ? undefined : "transparent",
          transition: frame.shown
            ? `border-color ${frameFade}, background-color ${frameFade}`
            : "none",
        }
      }
    >
      {/* Browser chrome: the From Royce frame, with the viewport switch built in. */}
      <div
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 border-b border-black/8 bg-[#f0ebe5]"
        style={chromeStyle}
      >
        <div className="flex gap-1.5">
          <span className="w-2 h-2 rounded-full bg-black/15" />
          <span className="w-2 h-2 rounded-full bg-black/15" />
          <span className="w-2 h-2 rounded-full bg-black/15" />
        </div>
        <span className="font-anonymous text-[8px] tracking-[0.2em] uppercase text-black/35 bg-black/[0.04] rounded-full px-3 py-1 truncate max-w-[40vw]">
          {hasRealAddress(live) ? hostOf(live) : project.title}
        </span>
        <div className="flex justify-end">
          {live ? (
            <div
              className="flex items-center rounded-full bg-black/[0.05] p-0.5"
              role="group"
              aria-label="Preview size"
            >
              {(Object.keys(VIEWPORTS) as Mode[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={mode === key}
                  onClick={() => setMode(key)}
                  className={`rounded-full px-3 py-1 font-anonymous text-[7px] tracking-[0.25em] uppercase transition-all duration-300 ${
                    mode === key
                      ? "bg-white text-black/80 shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                      : "text-black/35 hover:text-black/65"
                  }`}
                >
                  {VIEWPORTS[key].label}
                </button>
              ))}
            </div>
          ) : (
            <span className="font-anonymous text-[7px] tracking-[0.25em] uppercase text-black/25">
              {project.index}
            </span>
          )}
        </div>
      </div>

      <div className="px-4 py-6 xl:px-12 xl:py-10">
        {live ? (
          <LiveFrame
            url={live}
            title={project.title}
            mode={mode}
            poster={project.src}
            reloadKey={reloadKey}
            tall={smallScreen && mode === "mobile"}
            ready={ready}
          />
        ) : (
          <div
            className="relative w-full overflow-hidden rounded-lg"
            style={{ aspectRatio: String(STAGE_ASPECT) }}
          >
            <Image
              src={project.src}
              alt={project.title}
              fill
              sizes={POSTER_SIZES}
              priority
              className="object-cover"
            />
          </div>
        )}
      </div>

      <div
        className="flex items-center justify-between gap-4 px-4 py-2.5 border-t border-black/8"
        style={chromeStyle}
      >
        <span className="font-anonymous text-[7px] tracking-[0.25em] uppercase text-black/30 tabular-nums">
          {live ? (
            <>
              {viewport.width} × {viewport.height}
              {dpr !== null && (
                <span className="ml-3 text-black/20">@{dpr}x</span>
              )}
            </>
          ) : (
            project.year
          )}
        </span>
        <div className="flex items-center gap-1">
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className={iconButton}
            >
              <MoreHorizontal size={14} />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute bottom-9 right-0 z-10 min-w-40 rounded-xl bg-[#f0ebe5] border border-black/10 p-1 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={copyLink}
                  className="w-full text-left rounded-lg px-3 py-2 font-anonymous text-[9px] tracking-[0.15em] uppercase text-black/60 hover:bg-black/[0.05]"
                >
                  Copy link
                </button>
                {live && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setReloadKey((k) => k + 1);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left rounded-lg px-3 py-2 font-anonymous text-[9px] tracking-[0.15em] uppercase text-black/60 hover:bg-black/[0.05]"
                  >
                    Replay preview
                  </button>
                )}
              </div>
            )}
            <span aria-live="polite" className="sr-only">
              {copied ? "Link copied" : ""}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SitePreview;
