import { test } from "node:test";
import assert from "node:assert/strict";
import { stripWeeks } from "./hero.ts";
import type { ContributionWeek } from "./github.ts";

// Each week carries its index as the date, so the tests can see which weeks were picked.
const weeks = (n: number): ContributionWeek[] =>
  Array.from({ length: n }, (_, i) => ({ contributionDays: [{ date: String(i), contributionCount: i, contributionLevel: "NONE" }] }));
const picked = (strip: (ContributionWeek | null)[]) => strip.map((w) => (w ? Number(w.contributionDays[0].date) : null));

test("stripWeeks: the 18 weeks ending at the current week", () => {
  assert.deepEqual(picked(stripWeeks(weeks(30), 25)), Array.from({ length: 18 }, (_, i) => 8 + i));
});

test("stripWeeks: early in the year, empty cells fill the left", () => {
  assert.deepEqual(picked(stripWeeks(weeks(5), 2)), [...Array(15).fill(null), 0, 1, 2]);
});

test("stripWeeks: never the empty weeks after the current one", () => {
  const strip = picked(stripWeeks(weeks(53), 10));
  assert.equal(strip.length, 18);
  assert.equal(strip.at(-1), 10);
});
