import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readPublicPhoto } from "./read-photo.ts";

test("readPublicPhoto: only the exact file name, as the server will see it", () => {
  const root = mkdtempSync(join(tmpdir(), "photos-"));
  try {
    mkdirSync(join(root, "travel"));
    writeFileSync(join(root, "travel", "IMG_1234.JPG"), new Uint8Array([0xff, 0xd8]));
    assert.deepEqual([...(readPublicPhoto(root, "/travel/IMG_1234.JPG") ?? [])], [0xff, 0xd8]);
    // A Mac finds this file whatever the case; the Linux server doesn't.
    assert.equal(readPublicPhoto(root, "/travel/img_1234.jpg"), null);
    assert.equal(readPublicPhoto(root, "/travel/missing.jpg"), null);
    assert.equal(readPublicPhoto(root, "/nowhere/IMG_1234.JPG"), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
