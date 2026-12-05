// The maths behind the Wall's camera: a move and a zoom of the board inside a fixed window, as maps do. The camera
// is where the board's top left sits in the frame (x, y) and how big the board shows (k). No Next or browser imports.

export type Camera = { x: number; y: number; k: number };
/** The frame, or the board at k 1, in CSS px. */
export type Size = { w: number; h: number };

/** One axis: 0 when the board fits the frame, else kept so the board always covers the frame. */
function clampAxis(pos: number, frame: number, content: number, k: number): number {
  const size = content * k;
  return size <= frame ? 0 : Math.min(Math.max(pos, frame - size), 0);
}

/** The camera moved so the board still covers the frame. The zoom is unchanged. */
export function clampCamera(cam: Camera, frame: Size, content: Size): Camera {
  return { x: clampAxis(cam.x, frame.w, content.w, cam.k), y: clampAxis(cam.y, frame.h, content.h, cam.k), k: cam.k };
}

/**
 * The camera after a pinch: the board point that was under the fingers (`from`, frame px) ends up under them again
 * (`to`) once the zoom has grown by `ratio`, kept between 1 and `maxK`.
 */
export function pinchCamera(
  cam: Camera,
  from: [number, number],
  to: [number, number],
  ratio: number,
  maxK: number,
  frame: Size,
  content: Size,
): Camera {
  const k = Math.min(Math.max(cam.k * ratio, 1), maxK);
  const px = (from[0] - cam.x) / cam.k;
  const py = (from[1] - cam.y) / cam.k;
  return clampCamera({ x: to[0] - px * k, y: to[1] - py * k, k }, frame, content);
}

/** The camera zoomed to `k` about a frame point, which stays where it is. */
export function zoomCamera(cam: Camera, k: number, at: [number, number], maxK: number, frame: Size, content: Size): Camera {
  return pinchCamera(cam, at, at, k / cam.k, maxK, frame, content);
}

/** A frame point as paint units (1000 across the board). `unitPx` is CSS px per paint unit at k 1. Not clamped or rounded. */
export function frameToPaint(cam: Camera, point: [number, number], unitPx: number): [number, number] {
  return [(point[0] - cam.x) / cam.k / unitPx, (point[1] - cam.y) / cam.k / unitPx];
}

/** How tall the frame is: the board's height, but no taller than the screen less the page around it, and never under 200. */
export function frameHeight(natural: number, viewport: number): number {
  return Math.max(200, Math.min(natural, viewport - 88 - 120));
}
