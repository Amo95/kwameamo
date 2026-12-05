// How big the Wall's board shows on each screen. The board is always laid out 1280px wide, so every note and every
// piece of paint sits in the same place everywhere; it is then shrunk to fit the wall's width. Phones stop shrinking at
// MIN_SCALE, so the writing stays readable, and swipe along the board instead. No Next or browser imports.

export const BOARD_W = 1280;
/** The smallest the board gets: about 10px for the smallest note text. Every iPad in portrait (744px up) still fits. */
export const MIN_SCALE = 0.55;
/** The page's side padding the wall breaks out of: 1rem each side. */
const GUTTER = 32;

export function wallScale(viewportWidth: number): number {
  return Math.min(1, Math.max(MIN_SCALE, Math.min(BOARD_W, viewportWidth - GUTTER) / BOARD_W));
}

/**
 * Sets `--wall-scale` before the page first paints, so the board never jumps, and again on resize. It runs as an
 * inline script ahead of the wall and works the same out as `wallScale`.
 */
export const WALL_SCALE_SCRIPT = `(function(){function s(){var w=Math.min(${BOARD_W},window.innerWidth-${GUTTER})/${BOARD_W};document.documentElement.style.setProperty("--wall-scale",String(Math.min(1,Math.max(${MIN_SCALE},w))))}s();window.addEventListener("resize",s)})()`;
