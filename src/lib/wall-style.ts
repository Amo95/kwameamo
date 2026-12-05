// How each message is written on the Wall. It comes from the name and message, plus the hand and decoration the
// visitor picked if any, so the server, the browser and the Add note preview all draw it the same way.

export const NOTE_COLOURS = ["yellow", "pink", "blue", "green", "purple"] as const;
// The stored colour names predate the inks, so each is named by the ink it writes in (notes and paint).
export const INK_NAMES: Record<(typeof NOTE_COLOURS)[number], string> = {
  yellow: "Black",
  pink: "Red",
  blue: "Blue",
  green: "Green",
  purple: "Purple",
};

export type Hand = "marker" | "caveat" | "gloria" | "apple" | "salt" | "tag" | "spray";
export type Deco = "none" | "box" | "circle" | "underline" | "wavy";
// Never bottom left: that is where the signature sits.
export type Corner = "tl" | "tr" | "br";
export type WallStyle = { hand: Hand; size: number; rotate: number; nudge: number; deco: Deco; corner: Corner };

/** Every hand a visitor can pick, in picker order, with the name shown under its tile. */
export const HAND_NAMES: Record<Hand, string> = {
  marker: "Marker",
  caveat: "Pen",
  gloria: "Doodle",
  apple: "Script",
  salt: "Chalk",
  tag: "Tag",
  spray: "Spray",
};
export const DECO_NAMES: Record<Deco, string> = { none: "None", box: "Box", circle: "Circle", underline: "Underline", wavy: "Wavy" };
/** The graffiti hands, which get a soft overspray halo. */
export const MISTY: ReadonlySet<Hand> = new Set<Hand>(["tag", "spray"]);

export const isHand = (v: unknown): v is Hand => typeof v === "string" && Object.hasOwn(HAND_NAMES, v);
export const isDeco = (v: unknown): v is Deco => typeof v === "string" && Object.hasOwn(DECO_NAMES, v);

// The hash picks only from the first five hands, in this order, so notes without a saved hand keep their look.
const HASHED_HANDS: Hand[] = ["marker", "caveat", "gloria", "apple", "salt"];
const DECOS: Deco[] = ["box", "circle", "underline", "wavy"];
const CORNERS: Corner[] = ["tl", "tr", "br"];
// Wide hands are written smaller so every message takes about the same room.
const SCALE: Record<Hand, number> = { marker: 0.85, caveat: 1, gloria: 0.75, apple: 0.6, salt: 0.6, tag: 0.95, spray: 0.66 };

export const PINNED_STYLE: WallStyle = { hand: "marker", size: 26, rotate: -2, nudge: 0, deco: "box", corner: "tr" };

// A string hash, then a mix of its bits, so each field of the style varies on its own.
function hash(text: string, salt: number): number {
  let h = salt;
  for (const char of text) h = (Math.imul(h, 31) + char.charCodeAt(0)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Font size in px: from 36 for a word down to 18 at 100 characters, times the hand's scale. */
export function sizeFor(hand: Hand, length: number): number {
  const t = Math.min(Math.max((length - 3) / 97, 0), 1);
  return Math.round(Math.min(Math.max((36 - 18 * t) * SCALE[hand], 14), 38));
}

export function wallStyle(
  name: string,
  message: string,
  chosen?: { hand?: string | null; deco?: string | null },
): WallStyle {
  // Trimmed as the server saves it, so the Add note preview matches the wall.
  const text = `${name.trim()}\n${message.trim()}`;
  const hand = isHand(chosen?.hand) ? chosen.hand : HASHED_HANDS[hash(text, 1) % HASHED_HANDS.length];
  const d = hash(text, 4) % 12;
  return {
    hand,
    size: sizeFor(hand, message.trim().length),
    rotate: ((hash(text, 2) % 101) - 50) / 10,
    nudge: (hash(text, 3) % 17) - 8,
    deco: isDeco(chosen?.deco) ? chosen.deco : d < 4 ? DECOS[d] : "none",
    corner: CORNERS[hash(text, 5) % CORNERS.length],
  };
}

/** A hidden note's place on the board: about its size, in px, with nothing of what it said or who said it. */
export type Blank = { id: string; blank: true; width: number; height: number };
export const isBlank = (note: object): note is Blank => "blank" in note;

// What WallWriting gives a note: at most 290px wide with 36px kept for its stickers, at least 92px tall, a 28px name
// line, and the padding of a box or circle around the message. Letters are about half as wide as they are tall.
const NOTE_MAX_W = 290;
const STICKER_ROOM = 36;
const NOTE_MIN_H = 92;
const NAME_LINE = 28;
// The name line: "~ name" in 17px Pen, 10px in from the left.
const NAME_SIZE = 17;
const NAME_INDENT = 10;
const LETTER = 0.5;
const DECO_PAD: Record<Deco, [number, number]> = { none: [0, 0], box: [24, 8], circle: [36, 16], underline: [0, 6], wavy: [0, 7] };

export function blankFor(note: { id: string; name: string; message: string; hand?: string | null; deco?: string | null }): Blank {
  const style = wallStyle(note.name, note.message, { hand: note.hand, deco: note.deco });
  const [padX, padY] = DECO_PAD[style.deco];
  const room = NOTE_MAX_W - STICKER_ROOM - padX;
  const textW = Math.max(1, note.message.trim().length) * style.size * LETTER;
  const leading = style.hand === "apple" || style.hand === "salt" ? 1.5 : 1.05;
  const lines = Math.ceil(textW / room);
  // A note is as wide as its widest line, and that can be the name.
  const nameW = (note.name.trim().length + 2) * NAME_SIZE * LETTER + NAME_INDENT;
  return {
    id: note.id,
    blank: true,
    width: Math.round(Math.min(NOTE_MAX_W, Math.max(Math.min(textW, room) + padX, nameW) + STICKER_ROOM)),
    height: Math.round(Math.max(NOTE_MIN_H, lines * style.size * leading + padY + NAME_LINE)),
  };
}

/** The word a picker tile writes: the message's first word, at most 10 letters, or "Akwaaba" before any. */
export function tileWord(message: string): string {
  const word = message.trim().split(/\s+/)[0];
  return word ? [...word].slice(0, 10).join("") : "Akwaaba";
}

/** The ink for a note's colour; anything unknown writes in black. */
export function inkFor(colour: string): string {
  return `var(--ink-${(NOTE_COLOURS as readonly string[]).includes(colour) ? colour : "yellow"})`;
}
