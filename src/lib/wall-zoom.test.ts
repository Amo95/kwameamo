import assert from "node:assert/strict";
import { test } from "node:test";
import { canvasRatio, MAX_CANVAS_PIXELS, strokeScale } from "./wall-zoom.ts";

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
