import { test } from "node:test";
import assert from "node:assert/strict";
import { blankFor } from "./wall-style.ts";
import { inkFor, isDeco, isHand, sizeFor, tileWord, wallStyle } from "./wall-style.ts";

test("wallStyle: same name and message give the same style", () => {
  assert.deepEqual(wallStyle("Esi", "Akwaaba"), wallStyle("Esi", "Akwaaba"));
});

test("wallStyle: every value in range", () => {
  for (let i = 0; i < 500; i++) {
    const s = wallStyle(`n${i}`, "x".repeat(1 + (i % 100)));
    assert.ok(["marker", "caveat", "gloria", "apple", "salt"].includes(s.hand));
    assert.ok(["none", "box", "circle", "underline", "wavy"].includes(s.deco));
    assert.ok(["tl", "tr", "br"].includes(s.corner));
    assert.ok(s.rotate >= -5 && s.rotate <= 5);
    assert.ok(s.nudge >= -8 && s.nudge <= 8);
    assert.ok(s.size >= 14 && s.size <= 38);
  }
});

test("wallStyle: about a third get a decoration", () => {
  const n = 1000;
  const decorated = Array.from({ length: n }, (_, i) => wallStyle(`v${i}`, "hi")).filter((s) => s.deco !== "none").length;
  assert.ok(decorated > n * 0.2 && decorated < n * 0.45, `${decorated} of ${n}`);
});

test("wallStyle: stickers never go bottom left, where the signature is", () => {
  const corners = new Set(Array.from({ length: 300 }, (_, i) => wallStyle(`c${i}`, "hello").corner));
  assert.deepEqual([...corners].sort(), ["br", "tl", "tr"]);
});

test("wallStyle: uses every hand", () => {
  const hands = new Set(Array.from({ length: 200 }, (_, i) => wallStyle(`h${i}`, "hello").hand));
  assert.equal(hands.size, 5);
});

test("sizeFor: a short message is written bigger than a long one in the same hand", () => {
  assert.ok(sizeFor("caveat", 3) > sizeFor("caveat", 100));
  assert.ok(sizeFor("salt", 3) > sizeFor("salt", 100));
  assert.ok(sizeFor("salt", 50) < sizeFor("caveat", 50));
});

test("inkFor: known colours map to their ink, anything else is black", () => {
  assert.equal(inkFor("blue"), "var(--ink-blue)");
  assert.equal(inkFor("orange"), "var(--ink-yellow)");
  assert.equal(inkFor(""), "var(--ink-yellow)");
});

test("wallStyle: spaces around the name or message don't change the look, as the server trims them", () => {
  assert.deepEqual(wallStyle(" Esi ", "Akwaaba\n"), wallStyle("Esi", "Akwaaba"));
});

test("wallStyle: a note with no saved choice looks as it did before", () => {
  assert.deepEqual(wallStyle("Esi", "Akwaaba"), { hand: "gloria", size: 26, rotate: -3, nudge: 6, deco: "none", corner: "tl" });
  assert.deepEqual(wallStyle("Kofi", "Loved the case studies"), { hand: "caveat", size: 32, rotate: 1.7, nudge: 1, deco: "none", corner: "tl" });
  assert.deepEqual(wallStyle("Ama", "Keep building 🔥"), { hand: "apple", size: 20, rotate: -4.3, nudge: 3, deco: "none", corner: "tl" });
  assert.deepEqual(wallStyle("Esi", "Akwaaba", { hand: null, deco: null }), wallStyle("Esi", "Akwaaba"));
});

test("wallStyle: the hash never picks a graffiti hand", () => {
  for (let i = 0; i < 500; i++) assert.ok(!["tag", "spray"].includes(wallStyle(`g${i}`, "hey").hand));
});

test("wallStyle: a saved hand and decoration replace the hashed ones", () => {
  const s = wallStyle("Esi", "Akwaaba", { hand: "spray", deco: "circle" });
  assert.equal(s.hand, "spray");
  assert.equal(s.deco, "circle");
  assert.equal(s.size, sizeFor("spray", 7));
});

test("wallStyle: a saved 'none' decoration removes the hashed one", () => {
  const decorated = Array.from({ length: 50 }, (_, i) => `d${i}`).find((n) => wallStyle(n, "hi").deco !== "none")!;
  assert.equal(wallStyle(decorated, "hi", { deco: "none" }).deco, "none");
});

test("wallStyle: unknown saved values fall back to the hash", () => {
  assert.deepEqual(wallStyle("Esi", "Akwaaba", { hand: "comic", deco: "x" }), wallStyle("Esi", "Akwaaba"));
});

test("wallStyle: tilt, nudge and corner do not depend on the choice", () => {
  const a = wallStyle("Esi", "Akwaaba");
  const b = wallStyle("Esi", "Akwaaba", { hand: "tag", deco: "box" });
  assert.deepEqual([b.rotate, b.nudge, b.corner], [a.rotate, a.nudge, a.corner]);
});

test("isHand and isDeco accept only known keys", () => {
  assert.ok(isHand("tag") && isHand("marker") && isDeco("none") && isDeco("wavy"));
  for (const bad of ["", "Tag", "<b>", "x".repeat(10_000), null, undefined, 3, "toString"]) {
    assert.ok(!isHand(bad) && !isDeco(bad));
  }
});

test("tileWord: the first word, at most 10 letters, Akwaaba when empty", () => {
  assert.equal(tileWord("Keep building"), "Keep");
  assert.equal(tileWord("   "), "Akwaaba");
  assert.equal(tileWord("supercalifragilistic"), "supercalif");
  assert.equal([...tileWord("🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥")].length, 10);
  assert.equal(tileWord("Ɛyɛ dɛ"), "Ɛyɛ");
});


test("blankFor: a hidden note's space carries no name or message", () => {
  const note = { id: "n1", name: "Secret Sam", message: "please hide this message", hand: null, deco: null };
  const b = blankFor(note);
  // Only its size: tilt and nudge change nothing in the layout, and they are hashes of the hidden text.
  assert.deepEqual(Object.keys(b).sort(), ["blank", "height", "id", "width"]);
  const json = JSON.stringify(b);
  assert.ok(!json.includes("Secret") && !json.includes("hide"), json);
});

test("blankFor: sized about like the note it stands in for", () => {
  const short = blankFor({ id: "a", name: "Ama", message: "hi!" });
  const long = blankFor({ id: "b", name: "Ama", message: "x".repeat(100) });
  assert.ok(long.height > short.height, `${long.height} > ${short.height}`);
  for (const b of [short, long]) assert.ok(b.width <= 290 && b.width > 0 && b.height >= 92, JSON.stringify(b));
});

test("blankFor: a long name widens a short note, as its name line does on the wall", () => {
  const short = blankFor({ id: "a", name: "Ama", message: "hi!" });
  const named = blankFor({ id: "b", name: "Kwabena Owusu-Ansah", message: "hi!" });
  assert.ok(named.width >= 200, `${named.width}`);
  assert.ok(named.width > short.width + 80, `${named.width} vs ${short.width}`);
  assert.ok(blankFor({ id: "c", name: "x".repeat(30), message: "hi!" }).width <= 290);
});
