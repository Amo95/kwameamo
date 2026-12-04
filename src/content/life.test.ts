import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lifeProblems } from "../lib/life.ts";
import { GYM_PHOTOS, LIFTS, TRAVEL } from "./life.ts";

const PUBLIC = join(import.meta.dirname, "..", "..", "public");

function readPhoto(path: string): Uint8Array | null {
  try {
    return readFileSync(join(PUBLIC, path));
  } catch {
    return null;
  }
}

test("the Travel and Gym content is ready to go live", () => {
  const problems = lifeProblems({ travel: TRAVEL, gymPhotos: GYM_PHOTOS, lifts: LIFTS }, readPhoto);
  assert.deepEqual(problems, [], `Fix these in src/content/life.ts:\n${problems.join("\n")}`);
});
