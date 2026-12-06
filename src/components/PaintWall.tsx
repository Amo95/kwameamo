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
import { clampCamera, frameHeight, frameToPaint, pinchCamera, zoomCamera, type Camera, type Size } from "@/lib/wall-camera";
import { MAX_BOARD_SCALE, STRAY_MS, canvasRatio, strokeScale } from "@/lib/wall-zoom";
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
 * in paint units: 1000 across the width, and the same unit down. `zoom` is how much bigger it shows than its CSS size,
 * so it stays sharp when the board is zoomed in.
 */
export function fitCanvas(canvas: HTMLCanvasElement, like: HTMLElement = canvas, zoom = 1): CanvasRenderingContext2D | null {
  const width = like.clientWidth;
  const height = like.clientHeight;
  const ratio = canvasRatio(width * zoom, height * zoom, window.devicePixelRatio || 1) * zoom;
  // Rounded down, so the canvas never passes the pixel cap.
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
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

/** Moves and zooms the board inside the wall: one transform, so the board is never laid out again. */
function showCamera(content: HTMLElement, { x, y, k }: Camera) {
  content.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`;
}

/** The window's size and the board's at k 1, measured when painting starts, and the most the camera may zoom. */
type View = { frame: Size; content: Size; maxK: number };

/** The window's middle: the point Fit and leaving zoom out about. */
const middle = ({ frame }: View): Point => [frame.w / 2, frame.h / 2];

/**
 * The writing layer's moves, filled in by it: hide while the board moves (its shadow on the board shows instead), draw
 * again sharp at the camera and show, or size the shadow to the board again and draw both.
 */
type LayerMoves = { hide: () => void; redraw: () => void; refit: () => void };
const noMoves: LayerMoves = { hide: () => {}, redraw: () => {}, refit: () => {} };

/**
 * The wall itself, with the board's paint drawn under the writing, and paint mode: a Paint button, a layer over the
 * paint area that takes the pointer, and a toolbar. Saved paint is drawn once, then again only when the wall changes
 * size, the theme changes or a zoom settles.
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
  const contentRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLCanvasElement>(null);
  const paintButton = useRef<HTMLButtonElement>(null);
  // The toolbar and Paint button are portalled to <body>: the wall sits inside transformed parents, which would pin
  // `position: fixed` to them instead of the screen.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const router = useRouter();

  const piece = useRef<Piece>({ id: "", strokes: [] });
  const [painting, setPainting] = useState(false);
  // The last of Pen or Spray picked, so switching between them keeps it.
  const [tool, setTool] = useState<Tool>("spray");
  // While painting, the wall is a fixed window and the board moves and zooms inside it: kept in refs so a pinch
  // doesn't re-render; the state only shows Fit. `moving` is true while fingers pinch.
  const camera = useRef<Camera>({ x: 0, y: 0, k: 1 });
  const view = useRef<View | null>(null);
  const moving = useRef(false);
  // Set while Fit glides, so nothing heavy draws during it.
  const glide = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Re-fit saved paint at the camera's zoom (soon, off screen) once a zoom settles; move or redraw the writing layer.
  const refitPaint = useRef(() => {});
  const layer = useRef<LayerMoves>(noMoves);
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
      const k = camera.current.k;
      const key = `${canvas.clientWidth}:${canvas.clientHeight}:${window.devicePixelRatio}:${k}:${Object.values(inks).join()}`;
      if (key === drawn) return;
      const first = !drawnBefore.current;
      drawn = key;
      stop();
      // The first draw goes straight on screen. Later ones, new paint arriving too, draw off screen and copy over in
      // one go when done, so the paint never blinks.
      const off = first ? canvas : document.createElement("canvas");
      const ctx = fitCanvas(off, canvas, k);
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
    // Waits again while fingers pinch or Fit glides: a draw then would cost slow frames.
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => (moving.current || glide.current ? later() : draw()), 150);
    };
    refitPaint.current = later;
    const resize = new ResizeObserver(later);
    resize.observe(canvas);
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => {
      stop();
      clearTimeout(timer);
      refitPaint.current = () => {};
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

  // Measures the window and the board at k 1 (its box over the camera's zoom, as the zoom is from its top left), sizes
  // the window no taller than the screen leaves room for, and keeps the camera inside them.
  const measure = useCallback(() => {
    const wall = wallRef.current;
    const content = contentRef.current;
    if (!wall || !content) return;
    const r = content.getBoundingClientRect();
    const k = camera.current.k;
    const board = { w: r.width / k, h: r.height / k };
    const frame = { w: wall.getBoundingClientRect().width, h: frameHeight(board.h, window.innerHeight) };
    wall.style.height = `${frame.h}px`;
    view.current = { frame, content: board, maxK: MAX_BOARD_SCALE / fitScale() };
    camera.current = clampCamera({ ...camera.current, k: Math.min(k, view.current.maxK) }, frame, board);
    showCamera(content, camera.current);
  }, []);

  // Painting: the wall becomes a fixed window and its sideways scroll becomes the camera's x. Measured once the layer
  // is mounted, at the screen height start() asked for.
  useLayoutEffect(() => {
    const wall = wallRef.current;
    const content = contentRef.current;
    if (!painting || !wall || !content) return;
    wall.style.overflow = "hidden";
    camera.current = { x: -wall.scrollLeft, y: 0, k: 1 };
    wall.scrollLeft = 0;
    content.style.transformOrigin = "0 0";
    measure();
  }, [painting, measure]);

  // Ends Fit's glide where it was headed, so a pinch or wheel move starts from there.
  const stopGlide = useCallback(() => {
    clearTimeout(glide.current);
    glide.current = undefined;
    if (contentRef.current) contentRef.current.style.transition = "";
  }, []);

  // The screen turned or resized, and --wall-scale with it: measure again and draw everything at the new sizes. Not
  // mid-pinch: then it waits for the pinch to end.
  const resized = useRef(false);
  const remeasure = useCallback(() => {
    resized.current = moving.current;
    if (moving.current) return;
    stopGlide();
    measure();
    setZoomed(camera.current.k > 1);
    layer.current.refit();
    refitPaint.current();
  }, [measure, stopGlide]);

  useEffect(() => {
    if (!painting) return;
    // Once a frame at most, after the page's own resize script has set --wall-scale.
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(remeasure);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [painting, remeasure]);

  // While fingers pinch, the board point between them stays under them, and the writing's shadow moves with it. Sets
  // no React state.
  const pinchTo = (from: Point, to: Point, scale: number) => {
    const wall = wallRef.current;
    const content = contentRef.current;
    const v = view.current;
    if (!wall || !content || !v) return;
    if (!moving.current) {
      moving.current = true;
      stopGlide();
      content.style.willChange = "transform";
    }
    const r = wall.getBoundingClientRect();
    const inFrame = (p: Point): Point => [p[0] - r.left, p[1] - r.top];
    camera.current = pinchCamera(camera.current, inFrame(from), inFrame(to), scale, v.maxK, v.frame, v.content);
    showCamera(content, camera.current);
    layer.current.hide();
  };

  // The pinch is over: the board is drawn sharp again at the zoom it reached, and Fit shows while zoomed in.
  const pinchEnd = () => {
    moving.current = false;
    if (contentRef.current) contentRef.current.style.willChange = "";
    setZoomed(camera.current.k > 1);
    refitPaint.current();
    if (resized.current) remeasure();
  };

  // Glides all the way out about the window's middle. The writing's shadow glides with the board, then the writing
  // draws sharp again once it lands.
  const fit = () => {
    const content = contentRef.current;
    const v = view.current;
    if (!content || !v) return;
    camera.current = zoomCamera(camera.current, 1, middle(v), v.maxK, v.frame, v.content);
    moving.current = false;
    content.style.willChange = "";
    stopGlide();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) layer.current.redraw();
    else {
      content.style.transition = "transform 200ms ease-out";
      layer.current.hide();
      glide.current = setTimeout(() => {
        glide.current = undefined;
        content.style.transition = "";
        layer.current.redraw();
      }, 250);
    }
    showCamera(content, camera.current);
    setZoomed(false);
    refitPaint.current();
  };

  // On a computer, the wheel or trackpad moves the board inside the window, so a tall board's bottom is reachable.
  // It never zooms: ctrl and wheel (a trackpad pinch) is left to the browser, and so is a move the board can't make,
  // so the page still scrolls over the wall.
  useEffect(() => {
    const wall = wallRef.current;
    if (!painting || !wall) return;
    const onWheel = (e: WheelEvent) => {
      const content = contentRef.current;
      const v = view.current;
      if (e.ctrlKey || !content || !v) return;
      // Lines, as some mice on Windows send, are about 16px each.
      const unit = e.deltaMode === 1 ? 16 : 1;
      const [dx, dy] = e.shiftKey && !e.deltaX ? [e.deltaY, 0] : [e.deltaX, e.deltaY];
      const c = camera.current;
      const next = clampCamera({ x: c.x - dx * unit, y: c.y - dy * unit, k: c.k }, v.frame, v.content);
      if (next.x === c.x && next.y === c.y) return;
      e.preventDefault();
      stopGlide();
      camera.current = next;
      showCamera(content, next);
      layer.current.redraw();
    };
    wall.addEventListener("wheel", onWheel, { passive: false });
    return () => wall.removeEventListener("wheel", onWheel);
  }, [painting, stopGlide]);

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

  // After leaving: the board zooms out about the window's middle, the camera's sideways position becomes the wall's
  // scroll and its downward position the page's, so the part being looked at stays in view. It resets as the paint
  // layer goes, so a piece being saved never blinks out, and before the screen paints, so no zoomed frame shows. Saved
  // paint re-fits at fit size, freeing the big canvas. start() hides Fit again.
  const wasPainting = useRef(false);
  useLayoutEffect(() => {
    const wall = wallRef.current;
    const content = contentRef.current;
    if (painting || !wasPainting.current || !wall || !content) return;
    const v = view.current;
    const cam = v ? zoomCamera(camera.current, 1, middle(v), v.maxK, v.frame, v.content) : camera.current;
    stopGlide();
    content.style.transform = "";
    content.style.transformOrigin = "";
    content.style.willChange = "";
    wall.style.height = "";
    wall.style.overflow = "";
    wall.scrollLeft = -cam.x;
    // The page moves down by as much as the window had scrolled the board up, so the rows in view stay put.
    if (cam.y < 0) window.scrollBy({ top: -cam.y, behavior: "instant" });
    camera.current = { x: 0, y: 0, k: 1 };
    view.current = null;
    moving.current = false;
    refitPaint.current();
  }, [painting, stopGlide]);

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
          place everywhere, then shrunk to fit (--wall-scale, set in the page head). Saved paint sits over it at the
          shrunk size. */}
      <div ref={contentRef} className="relative w-max">
        {/* Saved paint, under the writing. */}
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
        <div className="relative" style={BOARD_STYLE}>
          {/* While painting, the writing fades so the painter can see the paint, and ignores the pointer. */}
          <div className={`transition-opacity duration-200 ${painting ? "pointer-events-none opacity-40" : ""}`}>{children}</div>
        </div>
        {/* The piece being painted, moving with the board: shown only while the board moves. */}
        {painting && (
          <canvas ref={shadowRef} aria-hidden="true" className="pointer-events-none invisible absolute inset-0 h-full w-full" />
        )}
      </div>
      {/* The writing covers the window, outside the camera's transform, so it draws at the screen's full sharpness. */}
      {painting && (
        <PaintLayer
          piece={piece}
          cameraRef={camera}
          viewRef={view}
          shadowRef={shadowRef}
          movesRef={layer}
          tool={tool}
          ink={ink}
          saving={saving}
          undone={undone}
          onStrokes={setStrokes}
          onFull={() => setFull(true)}
          onPinch={pinchTo}
          onPinchEnd={pinchEnd}
        />
      )}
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
 * The layer over the wall's window while painting. It draws only the piece being painted, and only what each new point
 * adds, so painting stays smooth however much is on the wall underneath. One finger paints; two pinch to zoom and
 * drag, and nothing paints again until every finger has lifted. The canvas draws through the camera at the screen's
 * pixel ratio, so it holds only what is in the window. While the board moves it hides, and a shadow of the piece on
 * the board itself shows instead, then it draws sharp again. It sits in a box that takes the pointer, so it can hide.
 */
function PaintLayer({
  piece,
  cameraRef,
  viewRef,
  shadowRef,
  movesRef,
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
  /** Where the board shows in the window: the canvas draws through it, and a stroke started at a zoom is finer by it. */
  cameraRef: RefObject<Camera>;
  /** The board's size at k 1, for how big a paint unit is and where the board ends. */
  viewRef: RefObject<View | null>;
  /** A board-sized canvas inside the board's transform: the piece drawn again at fit, shown while the board moves. */
  shadowRef: RefObject<HTMLCanvasElement | null>;
  /** Filled with this layer's moves, for pinches, Fit and the wheel to call. */
  movesRef: RefObject<LayerMoves>;
  tool: Tool;
  ink: string;
  saving: boolean;
  undone: number;
  onStrokes: (n: number) => void;
  onFull: () => void;
  /** The point between the fingers before and after (client px), and the finger distance now over before. */
  onPinch: (from: Point, to: Point, scale: number) => void;
  /** The last finger of a pinch lifted, or a fresh touch cleared a stuck pinch: settle the zoom it reached. */
  onPinchEnd: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const ctx = useRef<CanvasRenderingContext2D | null>(null);
  const inks = useRef<Record<string, string>>({});
  const live = useRef<Live | null>(null);
  // Fingers down (client px), and whether they have pinched since all last lifted.
  const touches = useRef(new Map<number, Point>());
  const pinching = useRef(false);
  const shadowCtx = useRef<CanvasRenderingContext2D | null>(null);

  // Draws the piece at the camera: canvas px per CSS px `r`, and the camera's move and zoom. Then shows it in place of
  // the shadow, in the same task, so nothing blinks.
  const redraw = useCallback(() => {
    const canvas = ref.current;
    const v = viewRef.current;
    if (!canvas || !v) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const r = canvasRatio(w, h, window.devicePixelRatio || 1);
    canvas.width = Math.floor(w * r);
    canvas.height = Math.floor(h * r);
    const { x, y, k } = cameraRef.current;
    const s = r * k * (v.content.w / PAINT_W);
    ctx.current = canvas.getContext("2d");
    ctx.current?.setTransform(s, 0, 0, s, r * x, r * y);
    inks.current = themeInks();
    if (ctx.current) drawPiece(ctx.current, piece.current, inks.current);
    canvas.style.visibility = "";
    if (shadowRef.current) shadowRef.current.style.visibility = "";
  }, [piece, cameraRef, viewRef, shadowRef]);

  // While the board moves, the shadow moves with it and the window's canvas hides, as it holds only what was in view.
  const hide = useCallback(() => {
    if (ref.current) ref.current.style.visibility = "hidden";
    if (shadowRef.current) shadowRef.current.style.visibility = "visible";
  }, [shadowRef]);

  // The whole piece again, on the shadow too: after an undo, a dropped stray stroke or a theme change.
  const redrawAll = useCallback(() => {
    redraw();
    const shadow = shadowRef.current;
    const s = shadowCtx.current;
    if (!shadow || !s) return;
    s.save();
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.clearRect(0, 0, shadow.width, shadow.height);
    s.restore();
    drawPiece(s, piece.current, inks.current);
  }, [redraw, piece, shadowRef]);

  // Sizes the shadow to the board at fit, never at the camera's zoom (it only shows while the board moves, when a
  // little softness is fine), then draws both. When painting starts, and after the screen turns or resizes.
  const refit = useCallback(() => {
    const shadow = shadowRef.current;
    shadowCtx.current = shadow && fitCanvas(shadow);
    redrawAll();
  }, [shadowRef, redrawAll]);

  const end = useCallback(() => {
    clearInterval(live.current?.timer);
    live.current = null;
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    const shadow = shadowRef.current;
    if (!canvas) return;
    refit();
    movesRef.current = { hide, redraw, refit };
    // Re-fit when the window changes size, or strokes land off the pointer.
    let size = `${canvas.clientWidth}:${canvas.clientHeight}`;
    const resize = new ResizeObserver(() => {
      const now = `${canvas.clientWidth}:${canvas.clientHeight}`;
      if (now === size) return;
      size = now;
      // Not while pinching: nothing paints then, and re-fitting every frame would stutter. It re-fits once after.
      if (!pinching.current) redraw();
    });
    resize.observe(canvas);
    const theme = new MutationObserver(redrawAll);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => {
      movesRef.current = noMoves;
      resize.disconnect();
      theme.disconnect();
      end();
      // iOS caps total canvas memory and frees canvases late: let the shadow go now.
      if (shadow) {
        shadow.width = 0;
        shadow.height = 0;
      }
      shadowCtx.current = null;
    };
  }, [redraw, redrawAll, refit, hide, end, movesRef, shadowRef]);

  useEffect(() => {
    if (undone) redrawAll();
  }, [undone, redrawAll]);

  // Both axes in the same unit, 1000 across the board, so a circle stays round; y stops at the board's bottom. Tenths,
  // so a fine stroke at full zoom keeps its shape; a normal stroke stays in whole units.
  const toPaint = (e: { clientX: number; clientY: number }, scale = 1): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    const { content } = viewRef.current!;
    const unitPx = content.w / PAINT_W;
    const [px, py] = frameToPaint(cameraRef.current, [e.clientX - r.left, e.clientY - r.top], unitPx);
    const step = scale < 1 ? 10 : 1;
    const x = Math.round(px * step) / step;
    const y = Math.round(py * step) / step;
    return [Math.min(Math.max(x, 0), PAINT_W), Math.min(Math.max(y, 0), MAX_Y, Math.floor(content.h / unitPx))];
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
    const from = l.stroke.points.length / 2 - 1;
    for (const c of [ctx.current, shadowCtx.current]) if (c) drawStroke(c, piece.current.id, l.index, l.stroke, inks.current, from);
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
    redrawAll();
  };

  // The pinch is over: settle its zoom, then re-fit the canvas at it.
  const unpinch = () => {
    pinching.current = false;
    onPinchEnd();
    redraw();
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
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
    const scale = strokeScale(cameraRef.current.k);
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

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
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

  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (live.current?.pointerId === e.pointerId) end();
    if (touches.current.delete(e.pointerId) && !touches.current.size && pinching.current) unpinch();
  };

  return (
    <div
      ref={box}
      aria-label="Paint area"
      role="img"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(e) => e.preventDefault()}
      style={{ cursor: tool === "spray" ? SPRAY_CURSOR : "crosshair" }}
      className={`absolute touch-none inset-0 z-10 select-none rounded-3xl outline-dashed outline-2 -outline-offset-2 outline-foreground/35 [-webkit-touch-callout:none] ${saving ? "pointer-events-none" : ""}`}
    >
      <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full origin-top-left" />
    </div>
  );
}
