import assert from "node:assert/strict";
import { test } from "node:test";
import { canvasRatio, clampZoom, MAX_CANVAS_PIXELS, pinchScroll, strokeScale } from "./wall-zoom.ts";

test("clampZoom keeps the zoom between 1 and the most the board may grow", () => {
  assert.ok(Math.abs(clampZoom(9, 0.55) - 3 / 0.55) < 1e-9);
  assert.equal(clampZoom(0.5, 0.55), 1);
  assert.equal(clampZoom(4, 1), 3);
  assert.equal(clampZoom(3, 3), 1);
});

test("pinchScroll with no zoom follows the fingers", () => {
  const out = pinchScroll({
    scrollLeft: 50,
    scrollY: 400,
    wallLeft: 16,
    wallTop: 100,
    ratio: 1,
    from: [200, 300],
    to: [160, 270],
  });
  assert.equal(out.scrollLeft, 90);
  assert.equal(out.scrollY, 430);
});

test("pinchScroll keeps the board point under the fingers when the board grows", () => {
  const out = pinchScroll({
    scrollLeft: 50,
    scrollY: 400,
    wallLeft: 16,
    wallTop: 100,
    ratio: 2,
    from: [200, 300],
    to: [200, 300],
  });
  assert.equal(out.scrollLeft, 284);
  assert.equal(out.scrollY, 600);
});

test("canvasRatio keeps the canvas under the pixel cap", () => {
  assert.equal(canvasRatio(704, 440, 3), 3);
  const r = canvasRatio(1920, 2400, 3);
  assert.ok(r < 3);
  assert.ok(1920 * 2400 * r * r <= MAX_CANVAS_PIXELS + 1e-6);
  assert.equal(canvasRatio(0, 0, 2), 2);
});

test("strokeScale thins the pen as the board grows, between 0.1 and 1", () => {
  assert.equal(strokeScale(1), 1);
  assert.equal(strokeScale(0.8), 1);
  assert.equal(strokeScale(2), 0.5);
  assert.equal(strokeScale(3 / 0.55), 0.18);
  assert.equal(strokeScale(50), 0.1);
});
