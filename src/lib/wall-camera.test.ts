import assert from "node:assert/strict";
import { test } from "node:test";
import { clampCamera, frameHeight, frameToPaint, pinchCamera, zoomCamera } from "./wall-camera.ts";

const frame = { w: 358, h: 440 };
const content = { w: 704, h: 440 };
const cam = { x: -100, y: 0, k: 1 };

test("pinchCamera with no zoom follows the fingers when inside the bounds", () => {
  const big = { w: 1000, h: 1000 };
  const out = pinchCamera({ x: -100, y: -100, k: 1 }, [200, 300], [170, 280], 1, 5.45, frame, big);
  assert.deepEqual(out, { x: -130, y: -120, k: 1 });
});

test("pinchCamera keeps the content point under the fingers fixed", () => {
  const out = pinchCamera(cam, [179, 220], [179, 220], 2, 5.45, frame, content);
  assert.deepEqual(out, { x: -379, y: -220, k: 2 });
});

test("pinchCamera stops at maxK and at k 1", () => {
  assert.equal(pinchCamera(cam, [179, 220], [179, 220], 100, 5.45, frame, content).k, 5.45);
  assert.equal(pinchCamera(cam, [179, 220], [179, 220], 0.1, 5.45, frame, content).k, 1);
});

test("zoomCamera zooms about a point to the given k", () => {
  assert.deepEqual(zoomCamera(cam, 2, [179, 220], 5.45, frame, content), { x: -379, y: -220, k: 2 });
});

test("clampCamera keeps the content over the frame", () => {
  assert.equal(clampCamera({ x: 50, y: 20, k: 1 }, frame, content).x, 0);
  assert.equal(clampCamera({ x: 50, y: 20, k: 2 }, frame, content).y, 0);
  const right = clampCamera({ x: -5000, y: 0, k: 2 }, frame, content);
  assert.equal(right.x, 358 - 1408);
  assert.equal(right.k, 2);
});

test("clampCamera puts content smaller than the frame at 0", () => {
  assert.equal(clampCamera({ x: -30, y: -30, k: 1 }, frame, content).y, 0);
  assert.equal(clampCamera({ x: -30, y: 0, k: 1 }, { w: 800, h: 440 }, content).x, 0);
});

test("frameToPaint turns a frame point into paint units", () => {
  const near = (got: [number, number], want: [number, number]) =>
    got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 1e-9, `${got} vs ${want}`));
  near(frameToPaint({ x: 0, y: 0, k: 1 }, [70.4, 35.2], 0.704), [100, 50]);
  near(frameToPaint({ x: -704, y: -440, k: 2 }, [0, 0], 0.704), [500, 312.5]);
});

test("frameHeight fits the content and the screen, never under 200", () => {
  assert.equal(frameHeight(440, 844), 440);
  assert.equal(frameHeight(1126, 844), 636);
  assert.equal(frameHeight(500, 300), 200);
});
