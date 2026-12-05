// How big the Wall's board shows on each screen. The board is always laid out 1280px wide, so every note and every
// piece of paint sits in the same place everywhere; it is then shrunk to fit the wall's width. Phones stop shrinking at
// MIN_SCALE, so the writing stays readable, and swipe along the board instead. No Next or browser imports.

import { PAINT_H, PAINT_W } from "./paint.ts";

export const BOARD_W = 1280;
/** The smallest the board gets: about 10px for the smallest note text. Every iPad in portrait (744px up) still fits. */
export const MIN_SCALE = 0.55;
/** The page's side padding the wall breaks out of: 1rem each side. */
const GUTTER = 32;

export function wallScale(viewportWidth: number): number {
  return Math.min(1, Math.max(MIN_SCALE, Math.min(BOARD_W, viewportWidth - GUTTER) / BOARD_W));
}

/**
 * The board's own style, shared by the wall and its skeleton: 1280px wide, at least the old 16:10 paint box tall,
 * shrunk by --wall-scale. Spacing classes inside it count in px (Tailwind's --spacing), not rem, so a visitor's own
 * text size setting never rewraps the notes and moves them out from under the paint.
 */
export const BOARD_STYLE = {
  width: BOARD_W,
  minHeight: (BOARD_W * PAINT_H) / PAINT_W,
  zoom: "var(--wall-scale, 1)",
  "--spacing": "4px",
} as const;

/** The wall's CSS width: the board's shrunk width, or the screen less the gutter when the board is wider (phones). */
export const WALL_WIDTH = `min(${BOARD_W}px * var(--wall-scale, 1), 100vw - ${GUTTER}px)`;

/**
 * Sets `--wall-scale` before the page first paints, so the board never jumps, and again on resize, writing only when
 * it changes. It works the same out as `wallScale`, from the layout width (clientWidth), so a pinch-zoom never
 * resizes the board.
 */
export const WALL_SCALE_SCRIPT = `(function(){var r=document.documentElement,v;function s(){var w=Math.min(1,Math.max(${MIN_SCALE},Math.min(${BOARD_W},r.clientWidth-${GUTTER})/${BOARD_W}));if(w!==v){v=w;r.style.setProperty("--wall-scale",String(w))}}s();window.addEventListener("resize",s)})()`;
