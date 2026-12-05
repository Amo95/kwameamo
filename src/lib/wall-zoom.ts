// The limits behind zooming the Wall while painting: how far the board may grow, how fine a stroke gets, and how
// sharp a canvas may be before a phone refuses it. No Next or browser imports.

/** The board never shows bigger than this, so zooming is for reaching tight spots, not for reading. */
export const MAX_BOARD_SCALE = 3;
/** A touch this short and still is a stray one, not the start of a pinch. */
export const STRAY_MS = 300;
/** Phones refuse canvases much bigger than this many pixels. */
export const MAX_CANVAS_PIXELS = 8_000_000;

/** Canvas pixels per CSS pixel: the screen's, lowered when the canvas would pass MAX_CANVAS_PIXELS. */
export function canvasRatio(cssW: number, cssH: number, dpr: number): number {
  const area = cssW * cssH;
  return area > 0 ? Math.min(dpr, Math.sqrt(MAX_CANVAS_PIXELS / area)) : dpr;
}

/** How fine a stroke started at this zoom is: 1 over the zoom to two decimals, so it looks as wide as at fit. */
export function strokeScale(zoom: number): number {
  return Math.min(Math.max(Math.round(100 / zoom) / 100, 0.1), 1);
}

