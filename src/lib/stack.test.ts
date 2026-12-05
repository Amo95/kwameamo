import { test } from "node:test";
import assert from "node:assert/strict";
import { rotate, swipeOutcome } from "./stack.ts";

test("rotate: next sends the top card to the back", () => assert.deepEqual(rotate(["a", "b", "c"], 1), ["b", "c", "a"]));
test("rotate: previous brings the back card to the top", () => assert.deepEqual(rotate(["a", "b", "c"], -1), ["c", "a", "b"]));
test("rotate: one card stays put", () => {
  assert.deepEqual(rotate(["a"], 1), ["a"]);
  assert.deepEqual(rotate([], -1), []);
});

test("swipeOutcome: short drags spring back", () => {
  assert.equal(swipeOutcome(69, 0), "stay");
  assert.equal(swipeOutcome(-69, 0), "stay");
});
test("swipeOutcome: past 70px, left is next and right is previous", () => {
  assert.equal(swipeOutcome(-70, 0), "next");
  assert.equal(swipeOutcome(70, 0), "prev");
});
test("swipeOutcome: a quick flick counts from 20px", () => {
  assert.equal(swipeOutcome(-30, -0.6), "next");
  assert.equal(swipeOutcome(30, 0.6), "prev");
  assert.equal(swipeOutcome(-10, -2), "stay");
});
test("swipeOutcome: a flick against the drag doesn't throw the card", () => {
  assert.equal(swipeOutcome(-30, 0.6), "stay");
});
