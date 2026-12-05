"use client";

import {
  useCallback,
  useEffect,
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
import { canvasRatio } from "@/lib/wall-zoom";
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
 * Sizes a canvas to its CSS size and the screen's pixel ratio, scaled so drawing happens in paint units: 1000 across
 * the width, and the same unit down.
 */
export function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const width = canvas.clientWidth;
  const ratio = canvasRatio(width, canvas.clientHeight, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  const ctx = canvas.getContext("2d");
  const scale = (width / PAINT_W) * ratio;
  ctx?.setTransform(scale, 0, 0, scale, 0, 0);
  return ctx;
}

type Piece = { id: string; strokes: Stroke[] };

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
  const paintButton = useRef<HTMLButtonElement>(null);
  // The toolbar and Paint button are portalled to <body>: the wall sits inside transformed parents, which would pin
  // `position: fixed` to them instead of the screen.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const router = useRouter();

  const piece = useRef<Piece>({ id: "", strokes: [] });
  const [painting, setPainting] = useState(false);
  // The last of Pen or Spray picked, so switching to Move and back keeps it.
  const [tool, setTool] = useState<Tool>("spray");
  const [moving, setMoving] = useState(false);
  const [ink, setInk] = useState("yellow");
  const [strokes, setStrokes] = useState(0);
  const [undone, setUndone] = useState(0);
  const [full, setFull] = useState(false);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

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
      drawn = key;
      stop();
      const ctx = fitCanvas(canvas);
      if (!ctx) return;
      // A few pieces per frame, so a heavy board never freezes a phone's taps or scrolling.
      stop = drawInFrames(pieces, (p) => drawPiece(ctx, p, inks), {
        now: () => performance.now(),
        nextFrame: (f) => requestAnimationFrame(f),
        budgetMs: 8,
      });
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
    setPainting(true);
    const wall = wallRef.current;
    if (wall) {
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: wall.getBoundingClientRect().top + window.scrollY - 88, behavior: smooth ? "smooth" : "auto" });
    }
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

  // Back to the Paint button after leaving, for keyboard users.
  const wasPainting = useRef(false);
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
      <div className="relative w-max">
        {/* Saved paint, under the writing. */}
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
        <div className="relative" style={BOARD_STYLE}>
          {/* While painting, the writing fades so the painter can see the paint, and ignores the pointer. */}
          <div className={`transition-opacity duration-200 ${painting ? "pointer-events-none opacity-40" : ""}`}>{children}</div>
        </div>
        {painting && (
          <PaintLayer
            piece={piece}
            tool={tool}
            moving={moving}
            ink={ink}
            saving={saving}
            undone={undone}
            onStrokes={setStrokes}
            onFull={() => setFull(true)}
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
                tool={moving ? "move" : tool}
                ink={ink}
                canUndo={strokes > 0}
                saving={saving}
                full={full}
                error={error}
                onTool={(mode) => {
                  setMoving(mode === "move");
                  if (mode !== "move") setTool(mode);
                }}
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

type Live = { stroke: Stroke; index: number; pointerId: number; x: number; y: number; timer?: ReturnType<typeof setInterval> };

/**
 * The layer over the paint area while painting. It draws only the piece being painted, and only what each new point
 * adds, so painting stays smooth however much is on the wall underneath.
 */
function PaintLayer({
  piece,
  tool,
  moving,
  ink,
  saving,
  undone,
  onStrokes,
  onFull,
}: {
  piece: RefObject<Piece>;
  tool: Tool;
  /** Move: the finger scrolls the wall and the page instead of painting. */
  moving: boolean;
  ink: string;
  saving: boolean;
  undone: number;
  onStrokes: (n: number) => void;
  onFull: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ctx = useRef<CanvasRenderingContext2D | null>(null);
  const inks = useRef<Record<string, string>>({});
  const live = useRef<Live | null>(null);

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
      redraw();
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

  // Both axes in the same unit, 1000 across the board, so a circle stays round; y stops at the board's bottom.
  const toPaint = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    const unit = PAINT_W / r.width;
    const x = Math.round((e.clientX - r.left) * unit);
    const y = Math.round((e.clientY - r.top) * unit);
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

  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (moving || saving || live.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const list = piece.current.strokes;
    if (list.length >= MAX_STROKES || pointCount(list) >= MAX_POINTS) {
      onFull();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = toPaint(e);
    const stroke: Stroke = { tool, ink, points: [] };
    list.push(stroke);
    live.current = { stroke, index: list.length - 1, pointerId: e.pointerId, x, y };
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

  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const l = live.current;
    if (!l || e.pointerId !== l.pointerId) return;
    const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ev of coalesced.length ? coalesced : [e.nativeEvent]) {
      const [x, y] = toPaint(ev);
      l.x = x;
      l.y = y;
      if (l.stroke.tool !== "pen") continue;
      const p = l.stroke.points;
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) >= 2) add(x, y);
      if (!live.current) return;
    }
  };

  const up = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (live.current?.pointerId === e.pointerId) end();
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
      style={{
        cursor: moving ? "grab" : tool === "spray" ? SPRAY_CURSOR : "crosshair",
        touchAction: moving ? "pan-x pan-y" : "none",
      }}
      className={`absolute inset-0 z-10 h-full w-full select-none rounded-3xl outline-dashed outline-2 -outline-offset-2 outline-foreground/35 [-webkit-touch-callout:none] ${saving ? "pointer-events-none" : ""}`}
    />
  );
}
