// Drawing paint on a canvas, in paint units: the caller's transform scales them to the wall. The same functions draw
// the saved pieces and the piece being painted, so what the painter sees is what everyone gets.
import { PEN_WIDTH, eachSprayDot, strokeSeed, type PaintPiece, type Stroke } from "@/lib/paint";
import { NOTE_COLOURS } from "@/lib/wall-style";

/** The theme's ink colours right now, so paint follows light and dark like the writing. */
export function themeInks(): Record<string, string> {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(NOTE_COLOURS.map((c) => [c, style.getPropertyValue(`--ink-${c}`).trim() || "#1c1c1c"]));
}

/** Draws one stroke from point `from` on, so a stroke being painted only adds what is new. */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  pieceId: string,
  index: number,
  stroke: Stroke,
  inks: Record<string, string>,
  from = 0,
) {
  const colour = inks[stroke.ink] ?? inks.yellow;
  const p = stroke.points;
  const scale = stroke.scale ?? 1;
  if (stroke.tool === "spray") {
    ctx.fillStyle = colour;
    const seed = strokeSeed(pieceId, index);
    const dot = (x: number, y: number, size: number, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    };
    for (let i = from; i < p.length / 2; i++) eachSprayDot(seed, i, p[2 * i], p[2 * i + 1], dot, scale);
    ctx.globalAlpha = 1;
    return;
  }
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = PEN_WIDTH * scale;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (p.length === 2) {
    // A tap: a round dot.
    ctx.beginPath();
    ctx.arc(p[0], p[1], (PEN_WIDTH * scale) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const start = Math.max(from - 1, 0);
  ctx.beginPath();
  ctx.moveTo(p[2 * start], p[2 * start + 1]);
  for (let i = start + 1; i < p.length / 2; i++) ctx.lineTo(p[2 * i], p[2 * i + 1]);
  ctx.stroke();
}

export function drawPiece(ctx: CanvasRenderingContext2D, piece: PaintPiece, inks: Record<string, string>) {
  piece.strokes.forEach((stroke, i) => drawStroke(ctx, piece.id, i, stroke, inks));
}
