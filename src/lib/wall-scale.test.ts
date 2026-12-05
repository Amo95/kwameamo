import { test } from "node:test";
import assert from "node:assert/strict";
import { WALL_SCALE_SCRIPT, wallScale } from "./wall-scale.ts";

test("wallScale: phones keep the board readable and scroll it", () => {
  assert.equal(wallScale(320), 0.55);
  assert.equal(wallScale(375), 0.55);
});

test("wallScale: every iPad in portrait sees the whole board", () => {
  assert.equal(wallScale(744), 0.55625);
  assert.equal(wallScale(768), 0.575);
});

test("wallScale: computers fit the board, never larger than 1280px", () => {
  assert.equal(wallScale(1024), 0.775);
  assert.equal(wallScale(1440), 1);
});

// The script reads the layout viewport (clientWidth), not innerWidth, so a pinch-zoom on a tablet never resizes the board.
function runScript(width: number) {
  const set: [string, string][] = [];
  let onResize = () => {};
  const root = { clientWidth: width, style: { setProperty: (k: string, v: string) => set.push([k, v]) } };
  const win = { innerWidth: 9999, addEventListener: (_: string, f: () => void) => (onResize = f) };
  new Function("window", "document", WALL_SCALE_SCRIPT)(win, { documentElement: root });
  return { set, root, resize: () => onResize() };
}

test("WALL_SCALE_SCRIPT: sets the same scale before the page paints, and again on resize", () => {
  const s = runScript(768);
  assert.deepEqual(s.set, [["--wall-scale", "0.575"]]);
  s.root.clientWidth = 1440;
  s.resize();
  assert.deepEqual(s.set.at(-1), ["--wall-scale", "1"]);
});

test("WALL_SCALE_SCRIPT: a resize that doesn't change the scale writes nothing", () => {
  const s = runScript(375);
  s.root.clientWidth = 360;
  s.resize();
  assert.equal(s.set.length, 1);
});
