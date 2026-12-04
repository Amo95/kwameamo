"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { PAINT_H, PAINT_W, type PaintPiece } from "@/lib/paint";
import { drawPiece, themeInks } from "@/lib/paint-draw";

// The wall's paint area: 16:10, as wide as the wall, at its top. The wall is always at least that tall.
const WALL_MIN_HEIGHT = `calc(min(1280px, 100vw - 2rem) * ${PAINT_H / PAINT_W})`;

/** Sizes a canvas to its CSS width and the screen's pixel ratio, scaled so drawing happens in paint units. */
export function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const width = canvas.clientWidth;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(width * (PAINT_H / PAINT_W) * ratio);
  const ctx = canvas.getContext("2d");
  const scale = (width / PAINT_W) * ratio;
  ctx?.setTransform(scale, 0, 0, scale, 0, 0);
  return ctx;
}

/**
 * The wall itself, with the board's paint drawn under the writing. Paint is drawn once, then again only when the wall
 * changes size or the theme changes.
 */
export default function PaintWall({ pieces, children }: { board: number; pieces: PaintPiece[]; ready: boolean; children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // What was last drawn, so a resize or class change that changes neither the width nor the inks draws nothing.
    let drawn = "";
    const draw = () => {
      const inks = themeInks();
      const key = `${canvas.clientWidth}:${window.devicePixelRatio}:${Object.values(inks).join()}`;
      if (key === drawn) return;
      drawn = key;
      const ctx = fitCanvas(canvas);
      if (!ctx) return;
      for (const piece of pieces) drawPiece(ctx, piece, inks);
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
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    return () => {
      clearTimeout(timer);
      resize.disconnect();
      theme.disconnect();
    };
  }, [pieces]);

  return (
    <div
      className="relative left-1/2 w-[min(1280px,calc(100vw-2rem))] -translate-x-1/2 rounded-3xl bg-[var(--wall)]"
      style={{ minHeight: WALL_MIN_HEIGHT }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 aspect-[16/10] w-full rounded-t-3xl"
      />
      {pieces.length > 0 && (
        <p className="sr-only">
          {pieces.length} {pieces.length === 1 ? "piece" : "pieces"} of paint on this board.
        </p>
      )}
      <div className="relative">{children}</div>
    </div>
  );
}
