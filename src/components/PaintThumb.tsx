"use client";

import { useEffect, useRef } from "react";
import { PAINT_W, pieceHeight, type PaintPiece } from "@/lib/paint";
import { drawPiece, themeInks } from "@/lib/paint-draw";
import { fitCanvas } from "./PaintWall";

const THUMB_W = 96;

/** A small picture of one piece of paint, for the owner page: the board from its top down to the piece's lowest point. */
export default function PaintThumb({ piece }: { piece: PaintPiece }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const ctx = fitCanvas(canvas);
      if (ctx) drawPiece(ctx, piece, themeInks());
    };
    draw();
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    return () => theme.disconnect();
  }, [piece]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ width: THUMB_W, height: Math.round((THUMB_W * pieceHeight(piece)) / PAINT_W) }}
      className="shrink-0 rounded-lg bg-[var(--wall)]"
    />
  );
}
