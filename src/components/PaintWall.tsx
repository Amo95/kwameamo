"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { addPaint } from "@/app/guestbook/actions";
import { MAX_POINTS, MAX_STROKES, MAX_Y, PAINT_W, drawInFrames, pointCount, type PaintPiece, type Stroke, type Tool } from "@/lib/paint";
import { drawPiece, drawStroke, themeInks } from "@/lib/paint-draw";
import { BOARD_STYLE, WALL_WIDTH } from "@/lib/wall-scale";
import { STRAY_MS, canvasRatio, clampZoom, pinchScroll, strokeScale } from "@/lib/wall-zoom";
import PaintToolbar, { SprayIcon } from "./PaintToolbar";

const SPRAY_EVERY_MS = 16;

// Set when a visitor adds a note (AddNoteModal fires "wall:note-added"), so the wall scrolls to it once it arrives:
// kept outside the component, since adding from an older board moves to the newest one and mounts a new wall.
let newNote = false;
if (typeof window !== "undefined") window.addEventListener("wall:note-added", () => (newNote = true));
// A small spray can with its nozzle (top left) as the hot spot; touch shows no cursor.
const SPRAY_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g fill="none" stroke="#1c1c1c" stroke-width="1.6" stroke-linecap="round"><rect x="13" y="12" width="10" height="17" rx="2.5" fill="#fff"/><path d="M15.5 12V8h5v4M14 6h3"/></g><g fill="#1c1c1c"><circle cx="9" cy="5" r="1"/><circle cx="6" cy="3" r="1"/><circle cx="5" cy="7" r="1"/><circle cx="3" cy="4" r="1"/></g></svg>',
)}") 4 4, crosshair`;

const noSubscribe = () => () => {};

/**
 * Sizes a canvas to the CSS size of `like` (itself by default) and the screen's pixel ratio, scaled so drawing happens
 * in paint units: 1000 across the width, and the same unit down.
 */
export function fitCanvas(canvas: HTMLCanvasElement, like: HTMLElement = canvas): CanvasRenderingContext2D | null {
  const width = like.clientWidth;
  const ratio = canvasRatio(width, like.clientHeight, window.devicePixelRatio || 1);
  // Rounded down, so the canvas never passes the pixel cap.
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(like.clientHeight * ratio);
  const ctx = canvas.getContext("2d");
  const scale = (width / PAINT_W) * ratio;
  ctx?.setTransform(scale, 0, 0, scale, 0, 0);
  return ctx;
}

type Piece = { id: string; strokes: Stroke[] };

/** The board's scale at fit (--wall-scale, set in the page head). */
function fitScale(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--wall-scale")) || 1;
}

/** The screen's middle, kept inside the wall: the point a zoom-out holds still. */
function middle(wall: HTMLElement): Point {
  const r = wall.getBoundingClientRect();
  return [Math.min(Math.max(window.innerWidth / 2, r.left), r.right), Math.min(Math.max(window.innerHeight / 2, r.top), r.bottom)];
}

/**
 * The wall itself, with the board's paint drawn under the writing, and paint mode: a Paint button, a layer over the
 * paint area that takes the pointer, and a toolbar. Saved paint is drawn once, then again only when the wall changes
 * size or the theme changes.
 */
export default function PaintWall({
  board,
  notes,
  pieces,
  ready,
  children,
}: {
  board: number;
  /** How many real notes are on this board: when it grows after a visitor adds one, the wall scrolls to it. */
  notes: number;
  pieces: PaintPiece[];
  ready: boolean;
  children: ReactNode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const paintButton = useRef<HTMLButtonElement>(null);
  // The toolbar and Paint button are portalled to <body>: the wall sits inside transformed parents, which would pin
  // `position: fixed` to them instead of the screen.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const router = useRouter();

  const piece = useRef<Piece>({ id: "", strokes: [] });
  const [painting, setPainting] = useState(false);
  // The last of Pen or Spray picked, so switching between them keeps it.
  const [tool, setTool] = useState<Tool>("spray");
  // The pinch zoom over the fit scale: kept in a ref so a pinch doesn't re-render; the state only shows Fit.
  const zoom = useRef(1);
  // A pinch under way: how far the picture is stretched over that zoom, the content's height before it, and the exact
  // wall and page scroll it wants.
  const gesture = useRef<{ k: number; height: number; left: number; top: number; fit: number } | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [ink, setInk] = useState("yellow");
  const [strokes, setStrokes] = useState(0);
  const [undone, setUndone] = useState(0);
  const [full, setFull] = useState(false);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  // Whether the saved paint canvas has been drawn on yet: kept across new pieces, so they never clear it.
  const drawnBefore = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // What was last drawn, so a resize or class change that changes neither the width nor the inks draws nothing.
    let drawn = "";
    let stop = () => {};
    const draw = () => {
      const inks = themeInks();
      const key = `${canvas.clientWidth}:${canvas.clientHeight}:${window.devicePixelRatio}:${Object.values(inks).join()}`;
      if (key === drawn) return;
      const first = !drawnBefore.current;
      drawn = key;
      stop();
      // The first draw goes straight on screen. Later ones, new paint arriving too, draw off screen and copy over in
      // one go when done, so the paint never blinks.
      const off = first ? canvas : document.createElement("canvas");
      const ctx = fitCanvas(off, canvas);
      if (!ctx) return;
      drawnBefore.current = true;
      const done = () => {
        canvas.width = off.width;
        canvas.height = off.height;
        const shown = canvas.getContext("2d");
        shown?.setTransform(1, 0, 0, 1, 0, 0);
        // drawImage throws on an empty canvas, as when the wall is hidden.
        if (off.width && off.height) shown?.drawImage(off, 0, 0);
        // iOS caps total canvas memory and frees canvases late: let this one go now.
        if (off !== canvas) {
          off.width = 0;
          off.height = 0;
        }
      };
      // A few pieces per frame, so a heavy board never freezes a phone's taps or scrolling.
      const halt = drawInFrames(pieces, (p) => drawPiece(ctx, p, inks), {
        now: () => performance.now(),
        nextFrame: (f) => requestAnimationFrame(f),
        budgetMs: 8,
        done: first ? undefined : done,
      });
      // A stopped re-fit frees its off-screen canvas too, so repeated pinches don't pile them up on iOS.
      stop = () => {
        halt();
        if (off !== canvas) {
          off.width = 0;
          off.height = 0;
        }
      };
    };
    draw();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(draw, 150);
    };
    const resize = new ResizeObserver(later);
    resize.observe(canvas);
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => {
      stop();
      clearTimeout(timer);
      resize.disconnect();
      theme.disconnect();
    };
  }, [pieces]);

  const start = () => {
    piece.current = { id: crypto.randomUUID(), strokes: [] };
    setStrokes(0);
    setFull(false);
    setError("");
    setZoomed(false);
    setPainting(true);
    const wall = wallRef.current;
    if (wall) {
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: wall.getBoundingClientRect().top + window.scrollY - 88, behavior: smooth ? "smooth" : "auto" });
    }
  };

  // Zooms the board inside the wall. Given the point between the fingers before and after, scrolls the wall sideways
  // and the page up and down so the board point under it stays under it. Sets no React state, so the leave reset can
  // use it from an effect.
  const zoomBoard = useCallback((target: number, from?: Point, to?: Point, fitNow?: number) => {
    const wall = wallRef.current;
    const board = boardRef.current;
    if (!wall || !board) return;
    const fit = fitNow ?? fitScale();
    const next = clampZoom(target, fit);
    // Read before the zoom changes, and only when scrolling, so a plain zoom lays the board out once.
    let s: { scrollLeft: number; scrollY: number } | undefined;
    if (from && to) {
      const rect = wall.getBoundingClientRect();
      s = pinchScroll({
        scrollLeft: wall.scrollLeft,
        scrollY: window.scrollY,
        wallLeft: rect.left,
        wallTop: rect.top,
        ratio: next / zoom.current,
        from,
        to,
      });
    }
    // A plain number while zoomed, as iOS may refuse calc() in zoom; at fit, the variable, so the board follows the
    // screen's size again.
    board.style.zoom = next > 1 ? String(fit * next) : BOARD_STYLE.zoom;
    if (s) {
      wall.scrollLeft = s.scrollLeft;
      window.scrollTo({ top: s.scrollY, behavior: "instant" });
    }
    zoom.current = next;
  }, []);

  // As zoomBoard, and shows Fit only while zoomed in.
  const applyZoom = useCallback(
    (target: number, from?: Point, to?: Point, fitNow?: number) => {
      const was = zoom.current;
      zoomBoard(target, from, to, fitNow);
      if (zoom.current > 1 !== was > 1) setZoomed(zoom.current > 1);
    },
    [zoomBoard],
  );

  // While fingers pinch, the wall's picture is stretched, not laid out again: a phone keeps up. The board point between
  // the fingers stays under them, as with zoomBoard. Changes no zoom and no React state; endPinch applies it.
  const pinchTo = (from: Point, to: Point, scale: number) => {
    const wall = wallRef.current;
    const content = contentRef.current;
    if (!wall || !content) return;
    let g = gesture.current;
    if (!g) {
      g = gesture.current = { k: 1, height: content.offsetHeight, left: wall.scrollLeft, top: window.scrollY, fit: fitScale() };
      content.style.transformOrigin = "0 0";
      content.style.willChange = "transform";
    }
    // The browser rounds scroll positions to device pixels: work from the exact ones, so the rounding never adds up.
    // Far off means the browser stopped the scroll at an edge: take its value then.
    if (Math.abs(wall.scrollLeft - g.left) > 1) g.left = wall.scrollLeft;
    if (Math.abs(window.scrollY - g.top) > 1) g.top = window.scrollY;
    const k = clampZoom(zoom.current * g.k * scale, g.fit) / zoom.current;
    const rect = wall.getBoundingClientRect();
    const s = pinchScroll({
      scrollLeft: g.left,
      scrollY: g.top,
      wallLeft: rect.left,
      // Where the wall's top would be at the exact page scroll.
      wallTop: rect.top + window.scrollY - g.top,
      ratio: k / g.k,
      from,
      to,
    });
    content.style.transform = `scale(${k})`;
    // The wall grows with the picture, so the page can scroll to all of it.
    wall.style.height = `${g.height * k}px`;
    wall.scrollLeft = s.scrollLeft;
    window.scrollTo({ top: s.scrollY, behavior: "instant" });
    g.k = k;
    g.left = s.scrollLeft;
    g.top = s.scrollY;
  };

  // The pinch is over: the stretch goes and the board is laid out once at the zoom it reached. The scroll already fits
  // it. `show` false sets no React state, so the leave reset can use it from an effect.
  const endPinch = useCallback(
    (show: boolean) => {
      const g = gesture.current;
      const wall = wallRef.current;
      const content = contentRef.current;
      if (!g || !wall || !content) return;
      gesture.current = null;
      content.style.transform = "";
      content.style.transformOrigin = "";
      content.style.willChange = "";
      wall.style.height = "";
      (show ? applyZoom : zoomBoard)(zoom.current * g.k, undefined, undefined, g.fit);
    },
    [applyZoom, zoomBoard],
  );

  // Zooms all the way out about the screen's middle (kept inside the wall), so the wall stays in view.
  const fit = () => {
    const wall = wallRef.current;
    if (!wall) return;
    endPinch(true);
    const c = middle(wall);
    applyZoom(1, c, c);
  };

  const leave = useCallback(() => {
    piece.current = { id: "", strokes: [] };
    setPainting(false);
    setStrokes(0);
    setFull(false);
    setError("");
  }, []);

  const undo = () => {
    piece.current.strokes.pop();
    setStrokes(piece.current.strokes.length);
    setFull(false);
    setUndone((n) => n + 1);
  };

  const done = () => {
    const { id, strokes: list } = piece.current;
    if (!list.length) return;
    setError("");
    startSaving(async () => {
      // A dropped connection, or a page left open across a deploy, throws: keep the paint and say so.
      const result = await addPaint({ id, board, strokes: list }).catch(() => ({
        error: "That paint couldn't be saved. Check your connection and try again.",
      }));
      // Updates after an await need their own transition, so the overlay leaves in the same render that brings the
      // saved piece, with no blink.
      startSaving(() => {
        if (result.error) setError(result.error);
        else {
          leave();
          router.refresh();
        }
      });
    });
  };

  // Escape leaves without saving, as Cancel does.
  useEffect(() => {
    if (!painting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) leave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [painting, saving, leave]);

  // The newest note is last on the board: bring it into the middle of the wall. The browser works out where it is,
  // since engines disagree on positions inside a zoomed element; the page moves only if the note is off screen.
  const seen = useRef(-1);
  useEffect(() => {
    const grew = notes > seen.current;
    seen.current = notes;
    const wall = wallRef.current;
    if (!grew || !newNote || !wall) return;
    newNote = false;
    const last = [...wall.querySelectorAll("article")].at(-1);
    if (!last || wall.scrollWidth <= wall.clientWidth) return;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    last.scrollIntoView({ inline: "center", block: "nearest", behavior: smooth ? "smooth" : "auto" });
  }, [notes]);

  // After leaving: the wall back to fit about the screen's middle, so the new paint stays in view. It resets as the
  // paint layer goes, so a piece being saved never blinks out, and before the screen paints, so no zoomed frame shows
  // and saved paint never draws at the zoomed size. start() hides Fit again.
  const wasPainting = useRef(false);
  useLayoutEffect(() => {
    const wall = wallRef.current;
    if (painting || !wasPainting.current || !wall) return;
    endPinch(false);
    const c = middle(wall);
    zoomBoard(1, c, c);
    // A drag while zoomed may have scrolled the page past the wall's top: bring it back into view.
    const top = wall.getBoundingClientRect().top;
    if (top < 0) window.scrollTo({ top: top + window.scrollY - 88, behavior: "instant" });
  }, [painting, zoomBoard, endPinch]);

  // Back to the Paint button after leaving, for keyboard users.
  useEffect(() => {
    if (painting) wasPainting.current = true;
    else if (wasPainting.current) paintButton.current?.focus();
  }, [painting]);

  return (
    // The wall: as wide as the screen allows, up to 1280px. When the board is wider than that (phones), the wall
    // scrolls sideways inside itself; the page never does.
    <div
      ref={wallRef}
      tabIndex={0}
      role="region"
      aria-label="The Wall"
      style={{ width: WALL_WIDTH }}
      className="relative left-1/2 -translate-x-1/2 overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-3xl bg-[var(--wall)] [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground [&::-webkit-scrollbar]:hidden"
    >
      {/* The board is laid out 1280px wide on every screen, so every note and every piece of paint sits in the same
          place everywhere, then shrunk to fit (--wall-scale, set in the page head). The paint sits over it at the
          shrunk size, so pointer positions need no zoom maths. */}
      <div ref={contentRef} className="relative w-max">
        {/* Saved paint, under the writing. */}
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
        <div ref={boardRef} className="relative" style={BOARD_STYLE}>
          {/* While painting, the writing fades so the painter can see the paint, and ignores the pointer. */}
          <div className={`transition-opacity duration-200 ${painting ? "pointer-events-none opacity-40" : ""}`}>{children}</div>
        </div>
        {painting && (
          <PaintLayer
            piece={piece}
            zoom={zoom}
            tool={tool}
            ink={ink}
            saving={saving}
            undone={undone}
            onStrokes={setStrokes}
            onFull={() => setFull(true)}
            onPinch={pinchTo}
            onPinchEnd={() => endPinch(true)}
          />
        )}
      </div>
      {pieces.length > 0 && (
        <p className="sr-only">
          {pieces.length} {pieces.length === 1 ? "piece" : "pieces"} of paint on this board.
        </p>
      )}

      {mounted &&
        createPortal(
          <>
            <button
              ref={paintButton}
              type="button"
              onClick={start}
              disabled={!ready}
              hidden={painting}
              aria-label="Paint"
              title={ready ? "Paint on the Wall" : "Paint isn't ready yet."}
              className="fixed bottom-[9.5rem] right-7 z-50 grid h-12 w-12 place-items-center rounded-full bg-background text-foreground shadow-[0_2px_10px_rgba(0,0,0,0.14)] ring-1 ring-black/10 transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 dark:ring-white/15 sm:bottom-[6.5rem] sm:right-8"
            >
              <SprayIcon size={22} />
            </button>
            {painting && (
              <PaintToolbar
                tool={tool}
                ink={ink}
                canUndo={strokes > 0}
                saving={saving}
                full={full}
                error={error}
                zoomed={zoomed}
                onTool={setTool}
                onFit={fit}
                onInk={setInk}
                onUndo={undo}
                onCancel={leave}
                onDone={done}
              />
            )}
          </>,
          document.body,
        )}
    </div>
  );
}

type Live = {
  stroke: Stroke;
  index: number;
  pointerId: number;
  x: number;
  y: number;
  start: number;
  timer?: ReturnType<typeof setInterval>;
};
type Point = [number, number];

/**
 * The layer over the paint area while painting. It draws only the piece being painted, and only what each new point
 * adds, so painting stays smooth however much is on the wall underneath. One finger paints; two pinch to zoom and
 * drag, and nothing paints again until every finger has lifted.
 */
function PaintLayer({
  piece,
  zoom,
  tool,
  ink,
  saving,
  undone,
  onStrokes,
  onFull,
  onPinch,
  onPinchEnd,
}: {
  piece: RefObject<Piece>;
  /** The board's zoom over fit: a stroke started at a zoom is finer by it. */
  zoom: RefObject<number>;
  tool: Tool;
  ink: string;
  saving: boolean;
  undone: number;
  onStrokes: (n: number) => void;
  onFull: () => void;
  /** The point between the fingers before and after (client px), and the finger distance now over before. */
  onPinch: (from: Point, to: Point, scale: number) => void;
  /** The last finger of a pinch lifted, or a fresh touch cleared a stuck pinch: apply the zoom it reached. */
  onPinchEnd: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ctx = useRef<CanvasRenderingContext2D | null>(null);
  const inks = useRef<Record<string, string>>({});
  const live = useRef<Live | null>(null);
  // Fingers down (client px), and whether they have pinched since all last lifted.
  const touches = useRef(new Map<number, Point>());
  const pinching = useRef(false);

  const redraw = useCallback(() => {
    const canvas = ref.current;
    if (!canvas) return;
    ctx.current = fitCanvas(canvas);
    inks.current = themeInks();
    if (ctx.current) drawPiece(ctx.current, piece.current, inks.current);
  }, [piece]);

  const end = useCallback(() => {
    clearInterval(live.current?.timer);
    live.current = null;
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    redraw();
    // Re-fit when the board changes size either way (a late font can make it taller), or strokes land off the pointer.
    let size = `${canvas.clientWidth}:${canvas.clientHeight}`;
    const resize = new ResizeObserver(() => {
      const now = `${canvas.clientWidth}:${canvas.clientHeight}`;
      if (now === size) return;
      size = now;
      // Not while pinching: nothing paints then, and re-fitting every frame would stutter. It re-fits once after.
      if (!pinching.current) redraw();
    });
    resize.observe(canvas);
    const theme = new MutationObserver(redraw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => {
      resize.disconnect();
      theme.disconnect();
      end();
    };
  }, [redraw, end]);

  useEffect(() => {
    if (undone) redraw();
  }, [undone, redraw]);

  // Both axes in the same unit, 1000 across the board, so a circle stays round; y stops at the board's bottom. Tenths,
  // so a fine stroke at full zoom keeps its shape; a normal stroke stays in whole units.
  const toPaint = (e: { clientX: number; clientY: number }, scale = 1): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    const unit = PAINT_W / r.width;
    const step = scale < 1 ? 10 : 1;
    const x = Math.round((e.clientX - r.left) * unit * step) / step;
    const y = Math.round((e.clientY - r.top) * unit * step) / step;
    return [Math.min(Math.max(x, 0), PAINT_W), Math.min(Math.max(y, 0), MAX_Y, Math.floor(r.height * unit))];
  };

  // Adds a point to the stroke being painted and draws just that point.
  const add = (x: number, y: number) => {
    const l = live.current;
    if (!l) return;
    if (pointCount(piece.current.strokes) >= MAX_POINTS) {
      end();
      onFull();
      return;
    }
    l.stroke.points.push(x, y);
    if (ctx.current) drawStroke(ctx.current, piece.current.id, l.index, l.stroke, inks.current, l.stroke.points.length / 2 - 1);
  };

  // A second finger starts a pinch: it ends the first finger's stroke, and drops it if it had only just begun.
  const startPinch = () => {
    pinching.current = true;
    const l = live.current;
    if (!l || !touches.current.has(l.pointerId)) return;
    end();
    const list = piece.current.strokes;
    if (performance.now() - l.start >= STRAY_MS || list.at(-1) !== l.stroke) return;
    list.pop();
    onStrokes(list.length);
    redraw();
  };

  // The pinch is over: apply its zoom, then fit the canvas to the board's new size.
  const unpinch = () => {
    pinching.current = false;
    onPinchEnd();
    redraw();
  };

  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (saving) return;
    if (e.pointerType === "touch") {
      // The first finger of a fresh touch: forget any finger whose lift was lost, and end its stroke (kept as paint).
      if (e.isPrimary) {
        if (live.current && touches.current.has(live.current.pointerId)) end();
        touches.current.clear();
        if (pinching.current) unpinch();
      }
      touches.current.set(e.pointerId, [e.clientX, e.clientY]);
      e.currentTarget.setPointerCapture(e.pointerId);
      if (touches.current.size > 1 && !pinching.current) startPinch();
      if (pinching.current) return;
    }
    if (live.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const list = piece.current.strokes;
    if (list.length >= MAX_STROKES || pointCount(list) >= MAX_POINTS) {
      onFull();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const scale = strokeScale(zoom.current);
    const [x, y] = toPaint(e, scale);
    const stroke: Stroke = { tool, ink, points: [] };
    if (scale < 1) stroke.scale = scale;
    list.push(stroke);
    live.current = { stroke, index: list.length - 1, pointerId: e.pointerId, x, y, start: performance.now() };
    onStrokes(list.length);
    add(x, y);
    // Spray keeps puffing while pressed, moving or not, so holding still builds up paint.
    if (tool === "spray" && live.current) {
      live.current.timer = setInterval(() => {
        const l = live.current;
        if (l) add(l.x, l.y);
      }, SPRAY_EVERY_MS);
    }
  };

  // Zooms by how far the fingers spread, keeping the board under the point between them.
  const pinchStep = ([a, b]: Point[], [c, d]: Point[]) => {
    const was = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (was < 1) return;
    const mid = (p: Point, q: Point): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    onPinch(mid(a, b), mid(c, d), Math.hypot(c[0] - d[0], c[1] - d[1]) / was);
  };

  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const fingers = touches.current;
    if (fingers.has(e.pointerId)) {
      // Map order holds when a finger moves, so before[i] and after[i] are the same finger.
      const before = [...fingers.values()];
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinching.current) {
        if (before.length === 2) pinchStep(before, [...fingers.values()]);
        return;
      }
    }
    const l = live.current;
    if (!l || e.pointerId !== l.pointerId) return;
    const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ev of coalesced.length ? coalesced : [e.nativeEvent]) {
      const [x, y] = toPaint(ev, l.stroke.scale);
      l.x = x;
      l.y = y;
      if (l.stroke.tool !== "pen") continue;
      const p = l.stroke.points;
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) >= 2 * (l.stroke.scale ?? 1)) add(x, y);
      if (!live.current) return;
    }
  };

  const up = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (live.current?.pointerId === e.pointerId) end();
    if (touches.current.delete(e.pointerId) && !touches.current.size && pinching.current) unpinch();
  };

  return (
    <canvas
      ref={ref}
      aria-label="Paint area"
      role="img"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(e) => e.preventDefault()}
      style={{ cursor: tool === "spray" ? SPRAY_CURSOR : "crosshair" }}
      className={`absolute touch-none inset-0 z-10 h-full w-full select-none rounded-3xl outline-dashed outline-2 -outline-offset-2 outline-foreground/35 [-webkit-touch-callout:none] ${saving ? "pointer-events-none" : ""}`}
    />
  );
}
