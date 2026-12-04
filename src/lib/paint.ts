// Paint on the Wall: what a piece is, the limits the server holds it to, and the spray pattern every screen draws the
// same way. A board's paint area is 16:10, as wide as the wall, at its top; paint is stored in its own whole-number
// units so it lands in the same place on every screen. No Next or browser imports, so it can be unit tested.
import { NOTE_COLOURS } from "./wall-style.ts";

export const PAINT_W = 1000;
export const PAINT_H = 625;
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
export type Stroke = { tool: Tool; ink: string; points: number[] };
export type PaintPiece = { id: string; strokes: Stroke[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INKS: readonly string[] = NOTE_COLOURS;

export function pointCount(strokes: Stroke[]): number {
  return strokes.reduce((n, s) => n + s.points.length / 2, 0);
}

function checkStroke(s: unknown): Stroke | null {
  if (!s || typeof s !== "object") return null;
  const { tool, ink, points } = s as Record<string, unknown>;
  if ((tool !== "pen" && tool !== "spray") || typeof ink !== "string" || !INKS.includes(ink)) return null;
  // Length first, so an oversized array is refused before it is walked.
  if (!Array.isArray(points) || points.length < 2 || points.length % 2 || points.length > MAX_POINTS * 2) return null;
  for (let i = 0; i < points.length; i++) {
    const v = points[i];
    if (!Number.isInteger(v) || v < 0 || v > (i % 2 ? PAINT_H : PAINT_W)) return null;
  }
  return { tool, ink, points: points as number[] };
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

// A small seeded random generator (mulberry32) over a string hash, so a dot pattern depends only on where it is.
function random(seed: string): () => number {
  let a = 0;
  for (const c of seed) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One puff of spray: [x, y, size, alpha] squares in paint units, the same for the same piece, stroke and point. */
export function sprayDots(pieceId: string, stroke: number, point: number, x: number, y: number): [number, number, number, number][] {
  const r = random(`${pieceId}:${stroke}:${point}`);
  return Array.from({ length: DOTS_PER_PUFF }, () => {
    const angle = r() * Math.PI * 2;
    const distance = Math.sqrt(r()) * SPRAY_RADIUS;
    return [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 1.5 + r() * 2.5, 0.15 + r() * 0.25];
  });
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
