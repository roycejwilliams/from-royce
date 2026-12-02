import { useReducedMotion } from "../hooks/useReducedMotion";
import React, { useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrambleTextPlugin);

// The puzzle. Every other letter is noise (one row hides a word nobody circles).
const ROWS = [
  "BQERSADJP",
  "DESIGNERJ",
  "SNDRFGVYU",
  "PGKMAESXV",
  "FINMLOROY",
  "INNOVATOR",
  "PELUSIVEX",
  "CEFSKJIUY",
  "ARTISTALE",
];
const SIZE = ROWS.length;

type Cell = [row: number, col: number];
type Word = {
  label: string;
  row: number;
  col: number;
  length: number;
  down?: boolean;
  // Where the eye wanders before it lands on the word's first letter.
  scan: Cell[];
};

// Found in this order, the way a person would: look around, land on a first
// letter, trace along the word, strike it off the list, look again.
const WORDS: Word[] = [
  { label: "Designer", row: 1, col: 0, length: 8, scan: [[0, 2], [0, 5]] },
  { label: "Engineer", row: 1, col: 1, length: 8, down: true, scan: [[3, 5], [4, 2]] },
  { label: "Dev", row: 0, col: 6, length: 3, down: true, scan: [[5, 4], [3, 7]] },
  { label: "Elusive", row: 6, col: 1, length: 7, scan: [[4, 4], [7, 3]] },
  { label: "Artist", row: 8, col: 0, length: 6, scan: [[7, 6], [8, 4]] },
];

const cellsOf = (w: Word): Cell[] =>
  Array.from({ length: w.length }, (_, i) => [w.row + (w.down ? i : 0), w.col + (w.down ? 0 : i)]);

const FOUND = new Set<string>();
WORDS.forEach((w) => cellsOf(w).forEach(([r, c]) => FOUND.add(`${r}-${c}`)));

const COLUMN_LABELS = "ABCDEFGHI".split("");
const INK = "#1e1b18";
const MUTED = "#c2bab3"; // while scrambling
const UNSOLVED = "#a59c94"; // readable, so a visitor can search along
const GRAPHITE = "#35302c"; // the pencil
const NOISE = "#cbc4bd"; // once everything is found
const SCRAMBLE_DURATION = 2.4;

// Pacing of the search, in seconds.
const HOP = 0.5; // moving the eye from one spot to another
const LINGER = 0.28; // resting on a spot
const CIRCLE_BASE = 0.85; // drawing a circle: a fixed part...
const CIRCLE_PER_LETTER = 0.11; // ...plus a little for every letter
const AFTER_WORD = 0.55; // a breath before looking for the next


// The circles are drawn in a board of UNIT-sized cells.
const UNIT = 100;
const BOARD = SIZE * UNIT;

// A hand-drawn loop around a word: starts on the long edge just past the first
// letter, runs to the far end, comes back underneath, and overshoots its own
// start the way a pen does. `seed` gives each loop slightly different wobble.
function loopPath(w: Word, seed: number) {
  const wobble = (n: number) => ((Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1) * 3.2;
  const r = UNIT * 0.37;
  const k = r * 0.5523; // cubic approximation of a quarter circle
  const a = (w.down ? w.row : w.col) * UNIT + UNIT * 0.1; // near end, along the word
  const b = (w.down ? w.row + w.length : w.col + w.length) * UNIT - UNIT * 0.1; // far end
  const c = (w.down ? w.col : w.row) * UNIT + UNIT / 2; // centre line, across the word
  const top = c - r;
  const bottom = c + r;
  const third = (b - a - 2 * r) / 3;
  // Points are (along, across); a downward word swaps the axes.
  const pt = (along: number, across: number) =>
    w.down ? `${across.toFixed(1)} ${along.toFixed(1)}` : `${along.toFixed(1)} ${across.toFixed(1)}`;
  const start = a + r + UNIT * 0.2;
  return [
    `M ${pt(start, top + wobble(1))}`,
    // along the first edge
    `C ${pt(start + third, top + wobble(2) - 2)} ${pt(b - r - third, top + wobble(3) + 2)} ${pt(b - r, top + wobble(4))}`,
    // around the far end
    `C ${pt(b - r + k, top + wobble(4))} ${pt(b, c - k)} ${pt(b, c + wobble(5))}`,
    `C ${pt(b, c + k)} ${pt(b - r + k, bottom + wobble(6))} ${pt(b - r, bottom + wobble(6))}`,
    // back along the other edge
    `C ${pt(b - r - third, bottom + wobble(7) + 2)} ${pt(a + r + third, bottom + wobble(8) - 2)} ${pt(a + r, bottom + wobble(9))}`,
    // around the near end, finishing a touch outside where it began
    `C ${pt(a + r - k, bottom + wobble(9))} ${pt(a - 2, c + k)} ${pt(a - 2, c + wobble(10))}`,
    `C ${pt(a - 2, c - k)} ${pt(a + r - k, top - 5)} ${pt(a + r, top - 5)}`,
    // and past the start
    `C ${pt(a + r + UNIT * 0.25, top - 5)} ${pt(a + r + UNIT * 0.5, top + 1)} ${pt(a + r + UNIT * 0.75, top + 4)}`,
  ].join(" ");
}

const LOOPS = WORDS.map((w, i) => loopPath(w, i + 1));

// Each circle is its own small drawing, just bigger than its word. The pencil
// texture is recomputed on every frame of the stroke, so the area it covers is
// what the animation costs; one board-wide texture was too heavy for phones.
const LOOP_MARGIN = 28;
const LOOP_BOXES = WORDS.map((w) => {
  const x = w.col * UNIT - LOOP_MARGIN;
  const y = w.row * UNIT - LOOP_MARGIN;
  const width = (w.down ? 1 : w.length) * UNIT + LOOP_MARGIN * 2;
  const height = (w.down ? w.length : 1) * UNIT + LOOP_MARGIN * 2;
  const share = (n: number) => `${(n / BOARD) * 100}%`;
  return {
    viewBox: `${x} ${y} ${width} ${height}`,
    region: { x, y, width, height },
    style: { left: share(x), top: share(y), width: share(width), height: share(height) },
  };
});

function Intro() {
  const reduced = useReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const cells = gsap.utils.toArray<HTMLElement>(".scramble", root);
      const found = cells.filter((c) => c.dataset.found === "1");
      const noise = cells.filter((c) => c.dataset.found !== "1");
      const loops = gsap.utils.toArray<SVGPathElement>(".ws-capsule", root);
      const board = root.querySelector<HTMLElement>(".ws-board");
      const strikes = gsap.utils.toArray<HTMLElement>(".ws-strike", root);
      const labels = gsap.utils.toArray<HTMLElement>(".ws-word", root);
      const frame = gsap.utils.toArray<HTMLElement>(".ws-frame", root);
      const pen = root.querySelector<HTMLElement>(".ws-pen");
      const count = root.querySelector<HTMLElement>(".ws-count");
      const cellAt = ([r, c]: Cell) => cells[r * SIZE + c];

      if (reduced) {
        gsap.set(found, { opacity: 1, y: 0, color: INK });
        gsap.set(noise, { opacity: 1, y: 0, color: NOISE });
        gsap.set(loops, { opacity: 1, strokeDasharray: "none", strokeDashoffset: 0 });
        gsap.set(strikes, { scaleX: 1 });
        gsap.set(labels, { opacity: 0.4 });
        gsap.set(frame, { opacity: 1 });
        gsap.set(pen, { opacity: 0 });
        return;
      }

      // will-change only while the intro runs.
      gsap.set(cells, { opacity: 0, y: 10, color: MUTED, willChange: "opacity, transform, color" });
      // The stroke keeps a true 1px at any board size, so its dash is measured in
      // screen pixels: path length in board units times the board's scale.
      const scale = (board?.getBoundingClientRect().width ?? BOARD) / BOARD;
      // The pen moves by transform (no layout work per frame), in board pixels.
      const cellPx = UNIT * scale;
      const centre = ([r, c]: Cell) => ({ x: (c + 0.5) * cellPx, y: (r + 0.5) * cellPx });
      const lengths = loops.map((loop) => loop.getTotalLength());
      loops.forEach((loop, i) => {
        const dash = lengths[i] * scale + 2;
        // Hidden until its turn: an undrawn dash can still leave a speck at its start.
        gsap.set(loop, { opacity: 0, strokeDasharray: dash, strokeDashoffset: dash });
      });
      gsap.set(strikes, { scaleX: 0 });
      gsap.set(frame, { opacity: 0 });
      gsap.set(pen, { opacity: 0, scale: 0.4, ...centre([0, 0]), willChange: "transform, opacity" });
      if (count) count.textContent = "0";

      const tl = gsap.timeline();

      // 1. The board rises in from its centre; the frame follows.
      tl.to(cells, {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: "power2.out",
        stagger: { amount: 0.5, grid: [SIZE, SIZE], from: "center" },
      });
      tl.to(frame, { opacity: 1, duration: 0.9, ease: "power1.out" }, 0.3);

      // 2. Every letter scrambles, then settles into an unsolved puzzle.
      cells.forEach((cell) => {
        tl.to(
          cell,
          {
            duration: SCRAMBLE_DURATION,
            ease: "power2.inOut",
            scrambleText: {
              text: cell.dataset.char ?? "",
              chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
              revealDelay: 0.4,
              speed: 0.4,
            },
          },
          0.2,
        );
      });
      const settle = 0.2 + SCRAMBLE_DURATION;
      tl.to(cells, { color: UNSOLVED, duration: 0.8, ease: "power2.out" }, settle);

      // 3. Someone starts looking. The pen appears and takes its time.
      tl.to(pen, { opacity: 1, scale: 1, duration: 0.5, ease: "power2.out" }, settle + 0.6);
      tl.to({}, { duration: LINGER });

      WORDS.forEach((word, i) => {
        const letters = cellsOf(word);

        // Look around: a few stops, each with a short rest.
        word.scan.forEach((stop) => {
          tl.to(pen, { ...centre(stop), duration: HOP, ease: "sine.inOut" });
          tl.to({}, { duration: LINGER });
        });

        // Land on the first letter, then move the pen to where the circle starts.
        tl.to(pen, { ...centre(letters[0]), duration: HOP, ease: "sine.inOut" });
        tl.to({}, { duration: LINGER });
        const loop = loops[i];
        const total = lengths[i];
        const dash = total * scale + 2;
        const at = (progress: number) => {
          const point = loop.getPointAtLength(progress * total);
          return { x: point.x * scale, y: point.y * scale };
        };
        tl.to(pen, { ...at(0), duration: 0.3, ease: "sine.inOut" });

        // Circle the word: the line is drawn out from under the pen.
        const draw = CIRCLE_BASE + CIRCLE_PER_LETTER * word.length;
        const stroke = { progress: 0 };
        tl.addLabel(`circle-${i}`);
        tl.set(loop, { opacity: 1 }, `circle-${i}`);
        tl.to(
          stroke,
          {
            progress: 1,
            duration: draw,
            ease: "power1.inOut",
            onUpdate: () => {
              gsap.set(loop, { strokeDashoffset: dash * (1 - stroke.progress) });
              if (pen) gsap.set(pen, at(stroke.progress));
            },
          },
          `circle-${i}`,
        );
        // The letters darken as the pen passes over them on its way out.
        letters.forEach((cell, k) => {
          tl.to(cellAt(cell), { color: INK, duration: 0.3 }, `circle-${i}+=${(k / word.length) * draw * 0.42}`);
        });

        // Found. Strike it off the list, then a breath.
        tl.to(strikes[i], { scaleX: 1, duration: 0.5, ease: "power2.out" }, `circle-${i}+=${draw + 0.15}`);
        tl.to(labels[i], { opacity: 0.4, duration: 0.5, ease: "power2.out" }, "<");
        tl.call(() => { if (count) count.textContent = String(i + 1); }, undefined, "<+0.2");
        tl.to({}, { duration: AFTER_WORD });
      });

      // 4. Done: the pen lifts and the leftover letters recede.
      tl.to(pen, { opacity: 0, scale: 0.4, duration: 0.6, ease: "power2.in" });
      tl.to(noise, { color: NOISE, duration: 1.2, ease: "power2.inOut", stagger: { amount: 0.5, from: "random" } }, "<");
      // Fully drawn: drop the dash so the circles stay whole if the board resizes.
      tl.set(loops, { strokeDasharray: "none", strokeDashoffset: 0 });
      tl.set(cells, { willChange: "auto" });
      tl.set(pen, { willChange: "auto" });
    },
    { dependencies: [reduced], revertOnUpdate: true, scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      aria-label="Royce Williams: designer, engineer, dev, elusive, artist"
      className="relative w-full min-h-[calc(100svh-96px)] flex flex-col xl:px-24 px-6 pb-8 xl:pb-10"
      style={{ ["--cell" as string]: "clamp(26px, min(8vw, 6.2svh), 64px)" }}
    >
      {/* Board */}
      <div className="flex-1 flex items-center justify-center py-10">
        <div className="relative" aria-hidden="true">
          {/* Column and row coordinates */}
          <div className="ws-frame absolute left-0 bottom-full mb-3 xl:mb-4 grid w-full grid-cols-9 font-anonymous text-[7px] xl:text-[8px] tracking-[0.2em] text-black/25">
            {COLUMN_LABELS.map((label) => (
              <span key={label} className="text-center">{label}</span>
            ))}
          </div>
          <div className="ws-frame absolute top-0 right-full mr-3 xl:mr-4 grid h-full grid-rows-9 font-anonymous text-[7px] xl:text-[8px] tracking-[0.2em] text-black/25 tabular-nums">
            {ROWS.map((_, i) => (
              <span key={i} className="flex items-center justify-end">{String(i + 1).padStart(2, "0")}</span>
            ))}
          </div>

          {/* Corner ticks, in the manner of the splash's construction lines */}
          {["-top-3 -left-3 border-t border-l", "-top-3 -right-3 border-t border-r", "-bottom-3 -left-3 border-b border-l", "-bottom-3 -right-3 border-b border-r"].map((corner) => (
            <span key={corner} className={`ws-frame absolute w-3 h-3 border-black/20 ${corner}`} />
          ))}

          {/* Letters */}
          <div
            className="grid font-anonymous select-none"
            style={{
              gridTemplateColumns: `repeat(${SIZE}, var(--cell))`,
              gridAutoRows: "var(--cell)",
              fontSize: "calc(var(--cell) * 0.36)",
            }}
          >
            {ROWS.map((row, r) =>
              row.split("").map((char, c) => {
                const isFound = FOUND.has(`${r}-${c}`);
                return (
                  <span
                    key={`${r}-${c}`}
                    data-char={char}
                    data-found={isFound ? "1" : "0"}
                    className="scramble flex items-center justify-center"
                  >
                    {char}
                  </span>
                );
              }),
            )}
          </div>

          {/* Circles around found words, and the pen that draws them */}
          <div className="ws-board absolute inset-0 pointer-events-none">
            {LOOPS.map((d, i) => {
              const box = LOOP_BOXES[i];
              const filterId = `ws-pencil-${i}`;
              return (
                <svg
                  key={WORDS[i].label}
                  className="absolute overflow-visible [transform:translateZ(0)]"
                  style={box.style}
                  viewBox={box.viewBox}
                  fill="none"
                >
                  {/* Pencil: the line is roughened slightly and broken up by paper grain. */}
                  <defs>
                    <filter id={filterId} filterUnits="userSpaceOnUse" {...box.region}>
                      <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="3" result="warp" />
                      <feDisplacementMap in="SourceGraphic" in2="warp" scale="5" xChannelSelector="R" yChannelSelector="G" result="rough" />
                      <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="8" result="grain" />
                      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.9 0 0 0 1.62" result="tooth" />
                      <feComposite in="rough" in2="tooth" operator="in" />
                    </filter>
                  </defs>
                  <path
                    className="ws-capsule"
                    d={d}
                    filter={`url(#${filterId})`}
                    stroke={GRAPHITE}
                    strokeWidth={2.1}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    style={{
                      strokeOpacity: hovered === null ? 0.82 : hovered === i ? 1 : 0.22,
                      transition: "stroke-opacity 0.35s ease",
                    }}
                  />
                </svg>
              );
            })}
          </div>
          <span className="ws-pen absolute left-0 top-0 w-[6px] h-[6px] -ml-[3px] -mt-[3px] rounded-full bg-[#35302c] pointer-events-none opacity-0" />
        </div>
      </div>

      {/* Word list, count and scroll cue */}
      <div className="ws-frame grid grid-cols-2 xl:grid-cols-3 items-end gap-y-6">
        <div className="col-span-2 xl:col-span-1 flex flex-col gap-3">
          <span className="font-anonymous uppercase text-[8px] tracking-[0.35em] text-black/30">
            Find
          </span>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 xl:max-w-sm">
            {WORDS.map((word, i) => (
              <li
                key={word.label}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                className="relative flex items-baseline gap-2 font-anonymous uppercase text-[9px] xl:text-[10px] tracking-[0.25em] text-black/80 cursor-default"
              >
                <span className="text-[7px] text-black/30 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span className="ws-word relative">
                  {word.label}
                  <span className="ws-strike absolute left-0 right-0 top-1/2 h-px bg-black/60 origin-left" />
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="hidden xl:flex flex-col items-center gap-3">
          <span className="font-anonymous uppercase text-[7px] tracking-[0.4em] text-black/30">Scroll</span>
          <span className="w-px h-8 bg-black/20" />
        </div>

        <p className="col-span-2 xl:col-span-1 xl:text-right font-anonymous uppercase text-[8px] tracking-[0.35em] text-black/30 tabular-nums">
          <span className="ws-count text-black/70">{WORDS.length}</span> / {WORDS.length} found
        </p>
      </div>
    </section>
  );
}

export default Intro;
