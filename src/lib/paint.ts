// Paint on the Wall: what a piece is, the limits the server holds it to, and the spray pattern every screen draws the
// same way. The paint area is the whole board, laid out the same on every screen. Paint is stored in paint units,
// 1000 across the board's width (tenths allowed, for finer paint), and y uses the same unit from the board's top, so it lands in the same place
// everywhere. No Next or browser imports, so it can be unit tested.
import { NOTE_COLOURS } from "./wall-style.ts";

export const PAINT_W = 1000;
/** The board's least height in paint units: 16 by 10, the whole paint area before it grew to the board. */
export const PAINT_H = 625;
/** How far down paint can reach: 2048px on a 1280px board, taller than a full board. */
export const MAX_Y = 1600;
export const MAX_STROKES = 80;
/** Points (x, y pairs) in one piece: about a minute of spraying. */
export const MAX_POINTS = 4000;
/** What the Wall loads per board: the newest pieces until this many points, and never more than LOAD_PIECES. */
export const LOAD_POINTS = 40000;
export const LOAD_PIECES = 100;
export const SPRAY_RADIUS = 28;
export const PEN_WIDTH = 6;
const DOTS_PER_PUFF = 10;

export type Tool = "pen" | "spray";
export type Stroke = { tool: Tool; ink: string; points: number[]; scale?: number };
export type PaintPiece = { id: string; strokes: Stroke[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INKS: readonly string[] = NOTE_COLOURS;

export function pointCount(strokes: Stroke[]): number {
  return strokes.reduce((n, s) => n + s.points.length / 2, 0);
}

/** How tall a piece is in paint units: its lowest point, but never less than the old 16 by 10 box. */
export function pieceHeight(piece: PaintPiece): number {
  let low = PAINT_H;
  for (const s of piece.strokes) for (let i = 1; i < s.points.length; i += 2) low = Math.max(low, s.points[i]);
  return low;
}

function checkStroke(s: unknown): Stroke | null {
  if (!s || typeof s !== "object") return null;
  const { tool, ink, points, scale } = s as Record<string, unknown>;
  if ((tool !== "pen" && tool !== "spray") || typeof ink !== "string" || !INKS.includes(ink)) return null;
  // Length first, so an oversized array is refused before it is walked.
  if (!Array.isArray(points) || points.length < 2 || points.length % 2 || points.length > MAX_POINTS * 2) return null;
  for (let i = 0; i < points.length; i++) {
    const v = points[i];
    if (typeof v !== "number" || !(Math.abs(v * 10 - Math.round(v * 10)) < 1e-6) || v < 0 || v > (i % 2 ? MAX_Y : PAINT_W)) return null;
  }
  // Saved as small as they need to be: the checks allow a hair of error, the server keeps what it is given.
  const stroke: Stroke = { tool, ink, points: (points as number[]).map((v) => Math.round(v * 10) / 10) };
  if (scale === undefined || scale === 1) return stroke;
  // A finer stroke: a scale from 0.1 up to (not including) 1, in hundredths.
  if (typeof scale !== "number" || !(scale >= 0.1 && scale < 1) || !(Math.abs(scale * 100 - Math.round(scale * 100)) < 1e-6)) return null;
  return { ...stroke, scale: Math.round(scale * 100) / 100 };
}

/** A piece as the server will save it, or why not. Anything but the known fields is dropped. */
export function checkPiece(input: unknown, boards: number): { piece: PaintPiece & { board: number } } | { error: string } {
  const refuse = { error: "That paint couldn't be saved." };
  if (!input || typeof input !== "object") return refuse;
  const { id, board, strokes } = input as Record<string, unknown>;
  if (typeof id !== "string" || !UUID.test(id)) return refuse;
  if (!Number.isInteger(board) || (board as number) < 1 || (board as number) > boards) return refuse;
  if (!Array.isArray(strokes) || strokes.length === 0 || strokes.length > MAX_STROKES) return refuse;
  const checked: Stroke[] = [];
  for (const s of strokes) {
    const stroke = checkStroke(s);
    if (!stroke) return refuse;
    checked.push(stroke);
  }
  if (pointCount(checked) > MAX_POINTS) return { error: "That piece is too big. Try a smaller one." };
  return { piece: { id, board: board as number, strokes: checked } };
}

/** A stroke's spray seed: a hash of the piece id and stroke number, worked out once per stroke. */
export function strokeSeed(pieceId: string, stroke: number): number {
  let h = stroke + 1;
  for (let i = 0; i < pieceId.length; i++) h = (Math.imul(h, 31) + pieceId.charCodeAt(i)) | 0;
  return h;
}

/**
 * Calls `dot(x, y, size, alpha)` for each square in one puff of spray, in paint units. A small seeded generator
 * (mulberry32) over the stroke's seed and the point number, so the same puff always lands the same way, with no
 * allocation per dot (a heavy board draws hundreds of thousands).
 */
export function eachSprayDot(seed: number, point: number, x: number, y: number, dot: (x: number, y: number, size: number, alpha: number) => void, scale = 1) {
  let a = (Math.imul(seed, 0x9e3779b1) ^ point) | 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < DOTS_PER_PUFF; i++) {
    const angle = r() * Math.PI * 2;
    const distance = Math.sqrt(r()) * SPRAY_RADIUS * scale;
    dot(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, (1.5 + r() * 2.5) * scale, 0.15 + r() * 0.25);
  }
}

/** One puff of spray as [x, y, size, alpha] squares: the same for the same piece, stroke and point. */
export function sprayDots(pieceId: string, stroke: number, point: number, x: number, y: number, scale = 1): [number, number, number, number][] {
  const dots: [number, number, number, number][] = [];
  eachSprayDot(strokeSeed(pieceId, stroke), point, x, y, (dx, dy, size, alpha) => dots.push([dx, dy, size, alpha]), scale);
  return dots;
}

/** The owner's list: the pieces visitors can see and the hidden ones, each newest first, merged oldest first. */
export function mergeOldestFirst<T extends { created_at: string }>(visible: T[], hidden: T[]): T[] {
  return [...visible, ...hidden].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

const NOT_READY = ["PGRST202", "42883", "42P01", "PGRST205"];

/** What the add_wall_paint function (or the error calling it) means for the painter. */
export function saveResult(status: unknown, errorCode: string | undefined): { error?: string; success?: true } {
  if (errorCode && NOT_READY.includes(errorCode)) return { error: "Paint isn't ready yet." };
  if (!errorCode && status === "ok") return { success: true };
  if (!errorCode && status === "limit") return { error: "You've painted a lot already. Try again in an hour." };
  if (!errorCode && status === "exists") return { error: "That piece is already on the Wall." };
  return { error: "That paint couldn't be saved." };
}

/**
 * Calls `draw` on each item in order, a frame's budget at a time (then `done`, once, after the last), so a heavy board never freezes a phone: whatever
 * doesn't fit in this frame waits for the next. Returns a function that stops it.
 */
export function drawInFrames<T>(
  items: T[],
  draw: (item: T) => void,
  { now, nextFrame, budgetMs, done }: { now: () => number; nextFrame: (f: () => void) => void; budgetMs: number; done?: () => void },
): () => void {
  let i = 0;
  let stopped = false;
  const frame = () => {
    if (stopped) return;
    const start = now();
    while (i < items.length && now() - start < budgetMs) draw(items[i++]);
    if (i < items.length) nextFrame(frame);
    else done?.();
  };
  frame();
  return () => {
    stopped = true;
  };
}

/** The newest pieces that fit the Wall's load budget, returned oldest first so the newest is drawn on top. */
export function withinBudget<T extends { strokes: Stroke[] }>(newestFirst: T[]): T[] {
  const kept: T[] = [];
  let points = 0;
  for (const piece of newestFirst.slice(0, LOAD_PIECES)) {
    points += pointCount(piece.strokes);
    if (points > LOAD_POINTS) break;
    kept.push(piece);
  }
  return kept.reverse();
}
