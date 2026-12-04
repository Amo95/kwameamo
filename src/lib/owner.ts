// Who may hide things on the Wall: only a browser signed in with WALL_OWNER_KEY. The cookie holds an HMAC of a fixed
// label, never the key, so changing the key signs every browser out. No Next imports, so it can be unit tested.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const OWNER_COOKIE = "wall_owner";

/** A key short enough to guess turns owner mode off. */
export function ownerKeyUsable(key: string | undefined): key is string {
  return typeof key === "string" && key.length >= 32;
}

export function ownerToken(key: string): string {
  return createHmac("sha256", key).update("wall-owner-v1").digest("hex");
}

// Hashing both sides first gives equal-length buffers, so the comparison takes the same time whatever was typed.
function same(a: string, b: string): boolean {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** Whether what was typed on the owner page is the key. */
export function keyMatches(typed: unknown, key: string | undefined): boolean {
  return ownerKeyUsable(key) && typeof typed === "string" && same(typed, key);
}

/** Whether a request's cookie belongs to the owner. */
export function cookieIsOwner(cookie: string | undefined, key: string | undefined): boolean {
  return ownerKeyUsable(key) && typeof cookie === "string" && same(cookie, ownerToken(key));
}
