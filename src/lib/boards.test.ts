import { test } from "node:test";
import assert from "node:assert/strict";
import { boardFor, boardLinks, emptyWallText, onBoard } from "./boards.ts";

test("boardFor: boards fill 30 at a time, oldest first", () => {
  assert.deepEqual(boardFor(0, undefined), { board: 1, boards: 1, offset: 0 });
  assert.deepEqual(boardFor(30, undefined), { board: 1, boards: 1, offset: 0 });
  assert.deepEqual(boardFor(31, undefined), { board: 2, boards: 2, offset: 30 });
  assert.deepEqual(boardFor(95, "2"), { board: 2, boards: 4, offset: 30 });
});

test("boardFor: anything but a whole board number opens the newest board", () => {
  for (const bad of ["abc", "0", "-1", "1.5", "2e1", "999", "", " 2", ["1", "2"]]) {
    assert.equal(boardFor(95, bad).board, 4, String(bad));
  }
});

test("boardLinks: no index for one board, every number up to 7", () => {
  assert.deepEqual(boardLinks(1, 1), []);
  assert.deepEqual(boardLinks(3, 4), [1, 2, 3, 4]);
  assert.deepEqual(boardLinks(7, 7), [1, 2, 3, 4, 5, 6, 7]);
});

test("boardLinks: past 7, first, last and the neighbours of the current board", () => {
  assert.deepEqual(boardLinks(8, 20), [1, "gap", 7, 8, 9, "gap", 20]);
  assert.deepEqual(boardLinks(1, 20), [1, 2, "gap", 20]);
  assert.deepEqual(boardLinks(20, 20), [1, "gap", 19, 20]);
  assert.deepEqual(boardLinks(3, 20), [1, 2, 3, 4, "gap", 20]);
});

test("onBoard: a hidden note keeps its place as a blank, so no note moves", () => {
  const rows = [{ id: "a", hidden_at: null }, { id: "b", hidden_at: "2026-12-04T10:00:00Z" }, { id: "c" }];
  const blank = (r: { id: string }) => ({ id: r.id, blank: true as const });
  assert.deepEqual(onBoard(rows, false, blank), [rows[0], { id: "b", blank: true }, rows[2]]);
  assert.deepEqual(onBoard(rows, true, blank), rows);
});

test("emptyWallText: 'be the first' only when the whole Wall is empty", () => {
  assert.equal(emptyWallText(0, 0), "No notes from visitors yet. Be the first to leave one.");
  // 31 notes, the 31st hidden: the newest board is empty but the Wall is not.
  assert.equal(emptyWallText(0, 30), "Nothing showing on this board. Older notes are on the boards before it.");
  assert.equal(emptyWallText(5, 30), null);
});

test("boardFor: hidden notes still count, so boards never shift", () => {
  assert.deepEqual(boardFor(31, "2"), { board: 2, boards: 2, offset: 30 });
});
