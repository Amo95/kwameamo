// How each message is written on the Wall. It comes from the name and message alone, so the server, the browser and
// the Add note preview all draw it the same way.

export const NOTE_COLOURS = ["yellow", "pink", "blue", "green", "purple"] as const;

export type Hand = "marker" | "caveat" | "gloria" | "apple" | "salt";
export type Deco = "none" | "box" | "circle" | "underline" | "wavy";
// Never bottom left: that is where the signature sits.
export type Corner = "tl" | "tr" | "br";
export type WallStyle = { hand: Hand; size: number; rotate: number; nudge: number; deco: Deco; corner: Corner };

const HANDS: Hand[] = ["marker", "caveat", "gloria", "apple", "salt"];
const DECOS: Deco[] = ["box", "circle", "underline", "wavy"];
const CORNERS: Corner[] = ["tl", "tr", "br"];
// Wide hands are written smaller so every message takes about the same room.
const SCALE: Record<Hand, number> = { marker: 0.85, caveat: 1, gloria: 0.75, apple: 0.6, salt: 0.6 };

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

export function wallStyle(name: string, message: string): WallStyle {
  // Trimmed as the server saves it, so the Add note preview matches the wall.
  const text = `${name.trim()}\n${message.trim()}`;
  const hand = HANDS[hash(text, 1) % HANDS.length];
  const d = hash(text, 4) % 12;
  return {
    hand,
    size: sizeFor(hand, message.trim().length),
    rotate: ((hash(text, 2) % 101) - 50) / 10,
    nudge: (hash(text, 3) % 17) - 8,
    deco: d < 4 ? DECOS[d] : "none",
    corner: CORNERS[hash(text, 5) % CORNERS.length],
  };
}

/** The ink for a note's colour; anything unknown writes in black. */
export function inkFor(colour: string): string {
  return `var(--ink-${(NOTE_COLOURS as readonly string[]).includes(colour) ? colour : "yellow"})`;
}
