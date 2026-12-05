import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { lifeProblems } from "../lib/life.ts";
import { readPublicPhoto } from "../lib/read-photo.ts";
import { GYM_PHOTOS, LIFTS, TRAVEL } from "./life.ts";

const PUBLIC = join(import.meta.dirname, "..", "..", "public");

test("the Travel and Gym content is ready to go live", () => {
  const problems = lifeProblems({ travel: TRAVEL, gymPhotos: GYM_PHOTOS, lifts: LIFTS }, (path) => readPublicPhoto(PUBLIC, path));
  assert.deepEqual(problems, [], `Fix these in src/content/life.ts:\n${problems.join("\n")}`);
});
