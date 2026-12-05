"use client";

import { useEffect, useRef } from "react";
import type { PaintPiece } from "@/lib/paint";
import { drawPiece, themeInks } from "@/lib/paint-draw";
import { fitCanvas } from "./PaintWall";

/** A small picture of one piece of paint, for the owner page: the whole paint area, scaled down. */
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

  return <canvas ref={ref} aria-hidden="true" className="h-[60px] w-24 shrink-0 rounded-lg bg-[var(--wall)]" />;
}
