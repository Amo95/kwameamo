// Travel and Gym: the shape of the owner's content, and the checks `npm test` runs on it. No Node imports: the caller
// passes each photo's bytes, so the page can import the types and labels too.

export type Trip = { photo: string; place: string; month: string };
export type GymPhoto = { photo: string; caption: string; month: string };
export type Lift = { name: string; kg: number; date: string };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_TEXT = 40;
const MAX_BYTES = 8 * 1024 * 1024;

/** "2026-03" to "March 2026". */
export function monthLabel(month: string): string {
  const [year, m] = month.split("-");
  return `${MONTHS[Number(m) - 1]} ${year}`;
}

const text = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
// XMP is plain text, so a location written there is found by name.
const xmpGps = (bytes: Uint8Array, from: number, to: number) => /GPS(Latitude|Longitude)/.test(new TextDecoder().decode(bytes.subarray(from, to)));

// A TIFF block (what EXIF is): true when its first directory points to GPS data (tag 0x8825).
function tiffGps(bytes: Uint8Array, start: number, end: number): boolean {
  if (text(bytes, start, start + 6) === "Exif\0\0") start += 6;
  if (end - start < 8) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset + start, end - start);
  const order = text(bytes, start, start + 2);
  if (order !== "II" && order !== "MM") return false;
  const little = order === "II";
  const ifd = view.getUint32(4, little);
  if (ifd + 2 > view.byteLength) return false;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const at = ifd + 2 + i * 12;
    if (at + 2 > view.byteLength) return false;
    if (view.getUint16(at, little) === 0x8825) return true;
  }
  return false;
}

/** Whether a JPEG, PNG or WebP still says where it was taken (EXIF GPS, or an XMP location). */
export function hasGps(bytes: Uint8Array): boolean {
  const n = bytes.length;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    // JPEG: walk the segments up to the image data. APP1 holds EXIF or XMP.
    for (let at = 2; at + 4 <= n && bytes[at] === 0xff; ) {
      const marker = bytes[at + 1];
      if (marker === 0xda || marker === 0xd9) break;
      const end = Math.min(n, at + 2 + ((bytes[at + 2] << 8) | bytes[at + 3]));
      if (marker === 0xe1 && (tiffGps(bytes, at + 4, end) || xmpGps(bytes, at + 4, end))) return true;
      at = end;
    }
    return false;
  }
  if (text(bytes, 0, 4) === "\x89PNG") {
    // PNG: length, type, data, CRC. eXIf holds EXIF; iTXt can hold XMP.
    for (let at = 8; at + 8 <= n; ) {
      const size = ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
      const type = text(bytes, at + 4, at + 8);
      const end = Math.min(n, at + 8 + size);
      if (type === "eXIf" && tiffGps(bytes, at + 8, end)) return true;
      if (type === "iTXt" && xmpGps(bytes, at + 8, end)) return true;
      if (type === "IDAT" || type === "IEND") break;
      at = end + 4;
    }
    return false;
  }
  if (text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 12) === "WEBP") {
    // WebP: four-letter name, little-endian size, data padded to even.
    for (let at = 12; at + 8 <= n; ) {
      const size = (bytes[at + 4] | (bytes[at + 5] << 8) | (bytes[at + 6] << 16) | (bytes[at + 7] << 24)) >>> 0;
      const type = text(bytes, at, at + 4);
      const end = Math.min(n, at + 8 + size);
      if (type === "EXIF" && tiffGps(bytes, at + 8, end)) return true;
      if (type === "XMP " && xmpGps(bytes, at + 8, end)) return true;
      at = end + (size % 2);
    }
  }
  return false;
}

function isImage(bytes: Uint8Array): boolean {
  return (
    (bytes[0] === 0xff && bytes[1] === 0xd8) ||
    text(bytes, 0, 8) === "\x89PNG\r\n\x1a\n" ||
    (text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 12) === "WEBP")
  );
}

function photoProblems(who: string, folder: string, photo: string, readPhoto: (path: string) => Uint8Array | null): string[] {
  if (!new RegExp(`^/${folder}/[^/]+$`).test(photo) || photo.includes("..")) {
    return [`${who}: the photo must be a file in public/${folder}/, written like "/${folder}/name.jpg" (got "${photo}").`];
  }
  if (!/\.(jpe?g|png|webp)$/i.test(photo)) {
    return [`${who}: ${photo} must be a JPEG, PNG or WebP. On iPhone, export it as JPEG (Most Compatible).`];
  }
  const bytes = readPhoto(photo);
  if (!bytes) return [`${who}: ${photo} isn't in public/${folder}/.`];
  if (bytes.length > MAX_BYTES) return [`${who}: ${photo} is over 8 MB. Export a smaller copy.`];
  if (!isImage(bytes)) return [`${who}: ${photo} isn't really a JPEG, PNG or WebP.`];
  if (hasGps(bytes)) {
    return [`${who}: ${photo} still says where it was taken. Remove the location (iPhone: Share, Options, Location off) and add it again.`];
  }
  return [];
}

function textProblem(who: string, field: string, value: string): string[] {
  if (!value.trim()) return [`${who}: the ${field} is empty.`];
  if (value.length > MAX_TEXT) return [`${who}: the ${field} is ${value.length} characters. Keep it to ${MAX_TEXT}.`];
  return [];
}

function monthProblem(who: string, value: string): string[] {
  return MONTH.test(value) ? [] : [`${who}: "${value}" should be a month written like 2026-03.`];
}

/** Every mistake in the owner's content, one plain line each, naming the entry. Empty when all is well. */
export function lifeProblems(
  content: { travel: Trip[]; gymPhotos: GymPhoto[]; lifts: Lift[] },
  readPhoto: (path: string) => Uint8Array | null,
): string[] {
  const problems: string[] = [];
  content.travel.forEach((trip, i) => {
    const who = `Travel "${trip.place.trim() || `#${i + 1}`}"`;
    problems.push(...photoProblems(who, "travel", trip.photo, readPhoto), ...textProblem(who, "place", trip.place), ...monthProblem(who, trip.month));
  });
  content.gymPhotos.forEach((shot, i) => {
    const who = `Gym photo "${shot.caption.trim().slice(0, MAX_TEXT) || `#${i + 1}`}"`;
    problems.push(...photoProblems(who, "gym", shot.photo, readPhoto), ...textProblem(who, "caption", shot.caption), ...monthProblem(who, shot.month));
  });
  content.lifts.forEach((lift, i) => {
    const who = `Lift "${lift.name.trim() || `#${i + 1}`}"`;
    problems.push(...textProblem(who, "name", lift.name), ...monthProblem(who, lift.date));
    if (!(typeof lift.kg === "number" && Number.isFinite(lift.kg) && lift.kg > 0)) problems.push(`${who}: the weight should be a number of kg above 0.`);
  });
  return problems;
}
