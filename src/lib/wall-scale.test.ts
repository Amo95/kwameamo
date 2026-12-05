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

test("WALL_SCALE_SCRIPT: sets the same scale before the page paints, and again on resize", () => {
  const set: [string, string][] = [];
  let onResize = () => {};
  const win = { innerWidth: 768, addEventListener: (_: string, f: () => void) => (onResize = f) };
  const doc = { documentElement: { style: { setProperty: (k: string, v: string) => set.push([k, v]) } } };
  new Function("window", "document", WALL_SCALE_SCRIPT)(win, doc);
  assert.deepEqual(set, [["--wall-scale", "0.575"]]);
  win.innerWidth = 1440;
  onResize();
  assert.deepEqual(set.at(-1), ["--wall-scale", "1"]);
});
