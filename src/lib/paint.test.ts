import { test } from "node:test";
import assert from "node:assert/strict";
import { LOAD_PIECES, MAX_Y, PAINT_H, SPRAY_RADIUS, checkPiece, pieceHeight, drawInFrames, mergeOldestFirst, saveResult, sprayDots, withinBudget } from "./paint.ts";

const ID = "3f1c2b9a-8d7e-4c6b-9a5f-1e2d3c4b5a69";
const ok = { id: ID, board: 1, strokes: [{ tool: "spray", ink: "pink", points: [10, 20, 30, 40] }] };

test("checkPiece: a good piece passes", () => {
  assert.deepEqual(checkPiece(ok, 1), { piece: ok });
});

test("checkPiece: saves points and scale to the tenth and hundredth", () => {
  const input = { ...ok, strokes: [{ tool: "pen", ink: "pink", points: [10.5000001, 20], scale: 0.25000000001 }] };
  const res = checkPiece(input, 1);
  assert.ok("piece" in res);
  assert.deepEqual(res.piece.strokes[0].points, [10.5, 20]);
  assert.equal(res.piece.strokes[0].scale, 0.25);
});

test("checkPiece: refuses anything malformed or out of range", () => {
  const bad = [
    null, "x", { ...ok, id: "nope" }, { ...ok, board: 0 }, { ...ok, board: 2 }, { ...ok, board: "1" },
    { ...ok, strokes: "x" }, { ...ok, strokes: [] },
    { ...ok, strokes: [{ ...ok.strokes[0], tool: "brush" }] },
    { ...ok, strokes: [{ ...ok.strokes[0], ink: "orange" }] },
    { ...ok, strokes: [{ ...ok.strokes[0], points: [1, 2, 3] }] },
    { ...ok, strokes: [{ ...ok.strokes[0], points: [1.55, 2] }] },
    { ...ok, strokes: [{ ...ok.strokes[0], points: [-1, 2] }] },
    { ...ok, strokes: [{ ...ok.strokes[0], points: [1001, 2] }] },
    { ...ok, strokes: [{ ...ok.strokes[0], points: [1, 1601] }] },
    { ...ok, strokes: [{ ...ok.strokes[0], points: [NaN, 2] }] },
    { ...ok, strokes: [{ ...ok.strokes[0], points: [] }] },
    { ...ok, strokes: Array.from({ length: 81 }, () => ok.strokes[0]) },
    { ...ok, strokes: [{ ...ok.strokes[0], points: Array(8002).fill(1) }] },
  ];
  for (const input of bad) assert.ok("error" in checkPiece(input, 1), JSON.stringify(input)?.slice(0, 80));
});

test("checkPiece: keeps only the known fields", () => {
  const r = checkPiece({ ...ok, extra: 1, strokes: [{ ...ok.strokes[0], extra: 2 }] }, 1);
  assert.deepEqual(r, { piece: ok });
});

test("sprayDots: the same piece, stroke and point always give the same dots", () => {
  assert.deepEqual(sprayDots(ID, 0, 5, 100, 100), sprayDots(ID, 0, 5, 100, 100));
  assert.notDeepEqual(sprayDots(ID, 0, 5, 100, 100), sprayDots(ID, 0, 6, 100, 100));
});

test("sprayDots: about ten dots, all within the spray radius", () => {
  const dots = sprayDots(ID, 1, 2, 500, 300);
  assert.equal(dots.length, 10);
  for (const [x, y] of dots) assert.ok(Math.hypot(x - 500, y - 300) <= SPRAY_RADIUS);
});

test("withinBudget: newest pieces until the point budget, drawn oldest first", () => {
  const piece = (id: string, n: number) => ({ id, strokes: [{ tool: "pen" as const, ink: "blue", points: Array(n * 2).fill(1) }] });
  const kept = withinBudget([piece("new", 30000), piece("mid", 10000), piece("old", 5000)]);
  assert.deepEqual(kept.map((p) => p.id), ["mid", "new"]);
  assert.equal(withinBudget(Array.from({ length: 150 }, (_, i) => piece(`p${i}`, 1))).length, LOAD_PIECES);
});

test("mergeOldestFirst: the owner's visible and hidden pieces, oldest first", () => {
  const p = (id: string, t: number) => ({ id, created_at: new Date(t * 1000).toISOString() });
  const visible = [p("v3", 3), p("v1", 1)];
  const hidden = [p("h4", 4), p("h2", 2)];
  assert.deepEqual(mergeOldestFirst(visible, hidden).map((x) => x.id), ["v1", "h2", "v3", "h4"]);
});

test("saveResult: what the save function said, in the painter's words", () => {
  assert.deepEqual(saveResult("ok", undefined), { success: true });
  assert.match(saveResult("limit", undefined).error ?? "", /Try again in an hour/);
  assert.match(saveResult("exists", undefined).error ?? "", /already on the Wall/);
  for (const code of ["PGRST202", "42883", "42P01", "PGRST205"]) assert.equal(saveResult(null, code).error, "Paint isn't ready yet.");
  assert.equal(saveResult(null, "08006").error, "That paint couldn't be saved.");
  assert.equal(saveResult("anything else", undefined).error, "That paint couldn't be saved.");
});

test("drawInFrames: draws until the frame budget is spent, then carries on next frame, in order", () => {
  let clock = 0;
  const frames: (() => void)[] = [];
  const drawn: number[] = [];
  drawInFrames([1, 2, 3, 4, 5], (n) => { drawn.push(n); clock += 5; }, { now: () => clock, nextFrame: (f) => frames.push(f), budgetMs: 8 });
  assert.deepEqual(drawn, [1, 2]);
  frames.shift()!();
  assert.deepEqual(drawn, [1, 2, 3, 4]);
  frames.shift()!();
  assert.deepEqual(drawn, [1, 2, 3, 4, 5]);
  assert.equal(frames.length, 0);
});

test("drawInFrames: a cancelled draw draws nothing more", () => {
  const frames: (() => void)[] = [];
  const drawn: number[] = [];
  let clock = 0;
  const cancel = drawInFrames([1, 2, 3], (n) => { drawn.push(n); clock += 10; }, { now: () => clock, nextFrame: (f) => frames.push(f), budgetMs: 8 });
  cancel();
  frames.shift()?.();
  assert.deepEqual(drawn, [1]);
});


test("checkPiece: paint reaches down the whole board, to MAX_Y", () => {
  const low = { ...ok, strokes: [{ ...ok.strokes[0], points: [10, MAX_Y] }] };
  assert.deepEqual(checkPiece(low, 1), { piece: low });
  assert.deepEqual(checkPiece({ ...ok, strokes: [{ ...ok.strokes[0], points: [10, MAX_Y + 1] }] }, 1), { error: "That paint couldn't be saved." });
});

test("checkPiece: paint from the old 16 by 10 box still passes", () => {
  const old = { ...ok, strokes: [{ ...ok.strokes[0], points: [1000, 625, 0, 0] }] };
  assert.deepEqual(checkPiece(old, 1), { piece: old });
});

test("pieceHeight: the piece's lowest point, but never less than the old box", () => {
  const at = (y: number) => ({ id: ID, strokes: [{ tool: "pen" as const, ink: "pink", points: [5, 10, 5, y] }] });
  assert.equal(pieceHeight(at(300)), PAINT_H);
  assert.equal(pieceHeight(at(1400)), 1400);
});

test("checkPiece: keeps a finer scale and tenth points", () => {
  const fine = { ...ok, strokes: [{ ...ok.strokes[0], scale: 0.25, points: [10.5, 20.1] }] };
  assert.deepEqual(checkPiece(fine, 1), { piece: fine });
});

test("checkPiece: refuses a bad scale or hundredth points", () => {
  const bad: unknown[] = [0, 0.05, 1.5, -1, "0.5", NaN, 0.123].map((scale) => ({ ...ok, strokes: [{ ...ok.strokes[0], scale }] }));
  for (const p of [10.55, 10.05]) bad.push({ ...ok, strokes: [{ ...ok.strokes[0], points: [p, 20] }] });
  for (const input of bad) assert.ok("error" in checkPiece(input, 1), JSON.stringify(input));
});

test("checkPiece: drops a scale of 1", () => {
  const r = checkPiece({ ...ok, strokes: [{ ...ok.strokes[0], scale: 1 }] }, 1);
  assert.deepEqual(r, { piece: ok });
  assert.ok(!("scale" in (r as { piece: typeof ok }).piece.strokes[0]));
});

test("sprayDots: scale 1 is today's spray, and a smaller scale shrinks the puff", () => {
  assert.deepEqual(sprayDots(ID, 0, 5, 100, 100, 1), sprayDots(ID, 0, 5, 100, 100));
  for (const [x, y] of sprayDots(ID, 0, 5, 100, 100, 0.5)) assert.ok(Math.hypot(x - 100, y - 100) <= SPRAY_RADIUS * 0.5);
});

test("drawInFrames: calls done once after the last item, and not after a stop", () => {
  let clock = 0;
  const frames: (() => void)[] = [];
  let done = 0;
  const opts = { now: () => clock, nextFrame: (f: () => void) => frames.push(f), budgetMs: 8, done: () => done++ };
  drawInFrames([1, 2, 3, 4, 5], () => { clock += 5; }, opts);
  assert.equal(done, 0);
  frames.shift()!();
  assert.equal(done, 0);
  frames.shift()!();
  assert.equal(done, 1);
  const stop = drawInFrames([1, 2, 3], () => { clock += 10; }, opts);
  stop();
  frames.shift()?.();
  assert.equal(done, 1);
});
