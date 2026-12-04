"use server";

import { supabaseAdmin } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createHmac } from "node:crypto";
import { isReaction } from "@/lib/reactions";
import { isDeco, isHand } from "@/lib/wall-style";
import { readBoard } from "@/lib/wall-data";
import { boardFor } from "@/lib/boards";
import { checkPiece } from "@/lib/paint";

const COLOURS = ["yellow", "pink", "blue", "green", "purple"];
const AVATAR_SEED = /^[a-z0-9]{1,16}$/;
const NOTE_ID = /^[0-9a-f-]{36}$/i;
const NOTES_PER_HOUR = 3;
const PAINT_PER_HOUR = 5;

// A keyed hash of the visitor's IP, only to limit notes per visitor. Null when there is no IP (local dev).
async function visitorHash(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!ip || !key) return null;
  return createHmac("sha256", key).update(`wall:${ip}`).digest("hex");
}

/** One board of the visible notes, newest first, and where it sits among the boards. Never hidden notes. */
export async function getNotes(requested?: string | string[]) {
  const { notes, board, boards, shown } = await readBoard(requested, false);
  for (const note of notes) delete note.hidden_at;
  return { notes, board, boards, shown };
}

export async function addNote(formData: FormData) {
  // Server actions are public endpoints, so check everything here, not just in the form.
  const name = String(formData.get("name") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const colour = String(formData.get("colour") ?? "");
  const avatar = String(formData.get("avatar") ?? "");
  const hand = formData.get("hand");
  const deco = formData.get("deco");

  if (!name || !message) {
    return { error: "Name and message are required" };
  }

  if (name.length > 30) {
    return { error: "Name must be 30 characters or less" };
  }

  if (message.length > 100) {
    return { error: "Message must be 100 characters or less" };
  }

  const ipHash = await visitorHash();
  if (ipHash) {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count, error: countError } = await supabaseAdmin
      .from("guestbook")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", since);
    if (countError) {
      console.error("Error checking the note limit:", countError);
      return { error: "Failed to add note" };
    }
    if ((count ?? 0) >= NOTES_PER_HOUR) {
      return { error: "You've left a few notes already. Try again in an hour." };
    }
  }

  const note = {
    name,
    message,
    colour: COLOURS.includes(colour) ? colour : "yellow",
    avatar: AVATAR_SEED.test(avatar) ? avatar : null,
    ip_hash: ipHash,
  };
  let { error } = await supabaseAdmin
    .from("guestbook")
    .insert([{ ...note, hand: isHand(hand) ? hand : null, deco: isDeco(deco) ? deco : null }]);
  // Before supabase/2026-12-04-wall-hands.sql has run there are no hand or deco columns: save the note without them.
  if (error?.code === "PGRST204" || error?.code === "42703") {
    ({ error } = await supabaseAdmin.from("guestbook").insert([note]));
  }

  if (error) {
    console.error("Error adding note:", error);
    return { error: "Failed to add note" };
  }

  revalidatePath("/guestbook");
  return { success: true };
}

/** Turns one reaction on a note up or down, counted in the database in one statement. */
export async function reactToNote(noteId: string, kind: string, on: boolean) {
  if (typeof noteId !== "string" || !NOTE_ID.test(noteId) || !isReaction(kind) || typeof on !== "boolean") {
    return { error: "Couldn't react to that note" };
  }
  const { data, error } = await supabaseAdmin.rpc("react_to_note", { p_id: noteId, p_kind: kind, p_delta: on ? 1 : -1 });
  if (error || typeof data !== "number") {
    console.error("Error reacting to note:", error);
    return { error: "Couldn't react to that note" };
  }
  revalidatePath("/guestbook");
  return { success: true, count: data };
}

/** Saves one piece of paint on a board. Everything in it is checked here, since anyone can call this. */
export async function addPaint(input: unknown): Promise<{ error?: string; success?: true }> {
  const { count, error: countError } = await supabaseAdmin.from("guestbook").select("id", { count: "exact", head: true });
  if (countError) {
    console.error("Error counting notes:", countError);
    return { error: "That paint couldn't be saved." };
  }
  const checked = checkPiece(input, boardFor(count ?? 0, undefined).boards);
  if ("error" in checked) return checked;
  const { id, board, strokes } = checked.piece;

  const ipHash = await visitorHash();
  if (ipHash) {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count: painted, error } = await supabaseAdmin
      .from("wall_paint")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", since);
    if (error?.code === "42P01" || error?.code === "PGRST205") return { error: "Paint isn't ready yet." };
    if (error) {
      console.error("Error checking the paint limit:", error);
      return { error: "That paint couldn't be saved." };
    }
    if ((painted ?? 0) >= PAINT_PER_HOUR) return { error: "You've painted a lot already. Try again in an hour." };
  }

  const { error } = await supabaseAdmin.from("wall_paint").insert([{ id, board, strokes, ip_hash: ipHash }]);
  if (error?.code === "42P01" || error?.code === "PGRST205") return { error: "Paint isn't ready yet." };
  if (error?.code === "23505") return { error: "That piece is already on the Wall." };
  if (error) {
    console.error("Error adding paint:", error);
    return { error: "That paint couldn't be saved." };
  }
  revalidatePath("/guestbook");
  return { success: true };
}
