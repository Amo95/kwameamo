// The maths behind pinch-zooming the Wall while painting: how far the board may grow, where to scroll so the point
// between the fingers stays put, and how sharp a canvas may be before a phone refuses it. No Next or browser imports.

/** The board never shows bigger than this, so zooming is for reaching tight spots, not for reading. */
export const MAX_BOARD_SCALE = 3;
/** A touch this short and still is a stray one, not the start of a pinch. */
export const STRAY_MS = 300;
/** Phones refuse canvases much bigger than this many pixels. */
export const MAX_CANVAS_PIXELS = 8_000_000;

/** The zoom, kept between 1 and the most that grows the board to MAX_BOARD_SCALE. */
export function clampZoom(zoom: number, fitScale: number): number {
  return Math.min(Math.max(zoom, 1), Math.max(1, MAX_BOARD_SCALE / fitScale));
}

/**
 * Where to scroll so the board point that was under the fingers (`from`, client px) is under them again (`to`) once
 * the board has grown by `ratio`. The wall scrolls sideways itself; up and down is the page's scroll.
 */
export function pinchScroll(p: {
  scrollLeft: number;
  scrollY: number;
  wallLeft: number;
  wallTop: number;
  ratio: number;
  from: [number, number];
  to: [number, number];
}): { scrollLeft: number; scrollY: number } {
  const bx = p.scrollLeft + p.from[0] - p.wallLeft;
  const by = p.from[1] - p.wallTop;
  return {
    scrollLeft: bx * p.ratio - (p.to[0] - p.wallLeft),
    scrollY: p.scrollY + p.wallTop + by * p.ratio - p.to[1],
  };
}

/** Canvas pixels per CSS pixel: the screen's, lowered when the canvas would pass MAX_CANVAS_PIXELS. */
export function canvasRatio(cssW: number, cssH: number, dpr: number): number {
  const area = cssW * cssH;
  return area > 0 ? Math.min(dpr, Math.sqrt(MAX_CANVAS_PIXELS / area)) : dpr;
}

/** How fine a stroke started at this zoom is: 1 over the zoom to two decimals, so it looks as wide as at fit. */
export function strokeScale(zoom: number): number {
  return Math.min(Math.max(Math.round(100 / zoom) / 100, 0.1), 1);
}

