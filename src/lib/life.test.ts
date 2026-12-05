import { test } from "node:test";
import assert from "node:assert/strict";
import { hasGps, lifeProblems, monthLabel } from "./life.ts";

// A minimal TIFF block: IFD0 with one entry. Tag 0x8825 points to GPS data; 0x010f is the camera make.
function tiff(tag: number, bigEndian = false): Uint8Array {
  const b = new Uint8Array(26);
  if (bigEndian) {
    b.set([0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8, 0, 1]);
    b.set([tag >> 8, tag & 0xff, 0, 4, 0, 0, 0, 1, 0, 0, 0, 26], 10);
  } else {
    b.set([0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0, 1, 0]);
    b.set([tag & 0xff, tag >> 8, 4, 0, 1, 0, 0, 0, 26, 0, 0, 0], 10);
  }
  return b;
}
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const jpeg = (t: Uint8Array) => new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, t.length + 8, ...ascii("Exif\0\0"), ...t, 0xff, 0xd9]);
const png = (t: Uint8Array) =>
  new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, t.length, ...ascii("eXIf"), ...t, 0, 0, 0, 0]);
const webp = (t: Uint8Array) =>
  new Uint8Array([...ascii("RIFF"), t.length + 12, 0, 0, 0, ...ascii("WEBP"), ...ascii("EXIF"), t.length, 0, 0, 0, ...t]);

test("hasGps: a JPEG with a GPS block", () => assert.equal(hasGps(jpeg(tiff(0x8825))), true));
test("hasGps: a JPEG without one", () => assert.equal(hasGps(jpeg(tiff(0x010f))), false));
test("hasGps: a JPEG with no EXIF at all", () => assert.equal(hasGps(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])), false));
test("hasGps: big-endian TIFF too", () => {
  assert.equal(hasGps(jpeg(tiff(0x8825, true))), true);
  assert.equal(hasGps(jpeg(tiff(0x010f, true))), false);
});
test("hasGps: PNG eXIf and WebP EXIF chunks", () => {
  assert.equal(hasGps(png(tiff(0x8825))), true);
  assert.equal(hasGps(png(tiff(0x010f))), false);
  assert.equal(hasGps(webp(tiff(0x8825))), true);
  assert.equal(hasGps(webp(tiff(0x010f))), false);
});
test("hasGps: a location written as XMP text", () => {
  const xmp = ascii('<x:xmpmeta><rdf:Description exif:GPSLatitude="5,36.1N"/></x:xmpmeta>');
  assert.equal(hasGps(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, xmp.length + 2, ...xmp, 0xff, 0xd9])), true);
});

test("hasGps: a fill byte before the EXIF marker", () => {
  const j = jpeg(tiff(0x8825));
  assert.equal(hasGps(new Uint8Array([0xff, 0xd8, 0xff, ...j.subarray(2)])), true);
});
test("hasGps: EXIF after the first image ends (Motion Photos, extra images)", () => {
  assert.equal(hasGps(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9, ...jpeg(tiff(0x8825))])), true);
});
test("hasGps: a PNG eXIf chunk after the image data", () => {
  const p = png(tiff(0x8825));
  const idat = [0, 0, 0, 1, ...ascii("IDAT"), 0, 0, 0, 0, 0];
  assert.equal(hasGps(new Uint8Array([...p.subarray(0, 8), ...idat, ...p.subarray(8)])), true);
});
test("hasGps: an odd EXIF header", () => {
  const t = tiff(0x8825);
  assert.equal(hasGps(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, t.length + 8, ...ascii("Exif\0\xff"), ...t, 0xff, 0xd9])), true);
});
test("hasGps: a location written in any letter case (drones write GpsLatitude)", () => {
  const xmp = ascii('<rdf:Description drone-dji:GpsLatitude="5.6"/>');
  assert.equal(hasGps(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, xmp.length + 2, ...xmp, 0xff, 0xd9])), true);
});

test("monthLabel", () => {
  assert.equal(monthLabel("2026-03"), "March 2026");
  assert.equal(monthLabel("2025-12"), "December 2025");
});

test("lifeProblems: each kind of mistake is named", () => {
  const ok = jpeg(tiff(0x010f));
  const read = (p: string) =>
    p === "/travel/a.jpg" || p === "/gym/x.jpg"
      ? ok
      : p === "/travel/gps.jpg"
        ? jpeg(tiff(0x8825))
        : p === "/travel/big.jpg"
          ? Object.assign(new Uint8Array(8 * 1024 * 1024 + 1), { 0: 0xff, 1: 0xd8 })
          : p === "/travel/fake.jpg"
            ? new Uint8Array([1, 2, 3, 4])
            : null;
  const problems = lifeProblems(
    {
      travel: [
        { photo: "/travel/a.jpg", place: "Cape Coast, Ghana", month: "2026-03" },
        { photo: "/travel/gps.jpg", place: "Lisbon", month: "2025-10" },
        { photo: "/travel/missing.jpg", place: "Aburi", month: "2025-07" },
        { photo: "/travel/a.heic", place: "Kumasi", month: "2025-05" },
        { photo: "/travel/big.jpg", place: "Accra", month: "2025-04" },
        { photo: "/travel/fake.jpg", place: "Ho", month: "2025-03" },
        { photo: "/gym/a.jpg", place: "Tema", month: "2025-02" },
        { photo: "/travel/a.jpg", place: "", month: "2025-13" },
      ],
      gymPhotos: [{ photo: "/gym/x.jpg", caption: "x".repeat(41), month: "2026-05" }],
      lifts: [{ name: "Deadlift", kg: 0, date: "May 2026" }],
    },
    read,
  );
  for (const needle of ["gps.jpg", "missing.jpg", "a.heic", "big.jpg", "fake.jpg", "Tema", "2025-13", "41", "Deadlift"]) {
    assert.ok(problems.some((p) => p.includes(needle)), `${needle} in ${JSON.stringify(problems)}`);
  }
  assert.ok(problems.some((p) => p.includes("empty")), "the empty place");
  assert.ok(!problems.some((p) => p.includes("Cape Coast")), "a good entry has no problem");
});

test("lifeProblems: a file name a web address can't carry", () => {
  const problems = lifeProblems({ travel: [{ photo: "/travel/my photo#1.jpg", place: "Accra", month: "2026-01" }], gymPhotos: [], lifts: [] }, () => null);
  assert.ok(problems.some((p) => p.includes("my photo#1.jpg") && p.includes("letters")), JSON.stringify(problems));
});

test("lifeProblems: nothing listed, nothing wrong", () => {
  assert.deepEqual(lifeProblems({ travel: [], gymPhotos: [], lifts: [] }, () => null), []);
});
