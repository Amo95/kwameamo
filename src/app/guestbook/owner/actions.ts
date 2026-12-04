"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { OWNER_COOKIE, keyMatches, ownerKeyUsable, ownerToken } from "@/lib/owner";
import { isOwner } from "@/lib/owner-session";

// Server actions are public endpoints: every one checks the key or the owner cookie itself.

const NOTE_ID = /^[0-9a-f-]{36}$/i;
const PAGE = "/guestbook/owner";

export async function signIn(_prev: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
  const key = process.env.WALL_OWNER_KEY;
  if (!ownerKeyUsable(key)) return { error: "Owner mode is off." };
  if (!keyMatches(formData.get("key"), key)) return { error: "That key doesn't match." };
  (await cookies()).set(OWNER_COOKIE, ownerToken(key), {
    httpOnly: true,
    secure: true,
    // Lax, so opening this page from a link still arrives signed in; actions are POSTs that Next checks for this site's
    // own origin.
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect(PAGE);
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(OWNER_COOKIE);
  redirect(PAGE);
}

// What each kind of thing on the Wall is called, where it is stored, and the migration that makes it hideable.
const KINDS = {
  note: { table: "guestbook", name: "note", migration: "supabase/2026-12-04-wall-owner.sql" },
  paint: { table: "wall_paint", name: "paint", migration: "supabase/2026-12-04-wall-paint.sql" },
} as const;

/** Hides a note or a piece of paint from the Wall, or brings it back. Nothing is ever deleted. */
async function setRowHidden(kind: keyof typeof KINDS, id: unknown, hidden: unknown): Promise<{ error?: string; success?: true }> {
  const { table, name, migration } = KINDS[kind];
  if (!(await isOwner())) return { error: "Only the owner can do that." };
  if (typeof id !== "string" || !NOTE_ID.test(id) || typeof hidden !== "boolean") {
    return { error: `Couldn't find that ${name}.` };
  }
  const { error } = await supabaseAdmin
    .from(table)
    .update({ hidden_at: hidden ? new Date().toISOString() : null })
    .eq("id", id);
  // A missing column (42703, PGRST204) or a missing table (42P01, PGRST205): the migration hasn't run.
  if (error && ["42703", "PGRST204", "42P01", "PGRST205"].includes(error.code)) {
    return { error: `Run ${migration} first.` };
  }
  if (error) {
    console.error(`Error hiding ${name}:`, error);
    return { error: `Couldn't change that ${name}.` };
  }
  revalidatePath("/guestbook");
  revalidatePath(PAGE);
  return { success: true };
}

export async function setHidden(noteId: string, hidden: boolean) {
  return setRowHidden("note", noteId, hidden);
}

export async function setPaintHidden(pieceId: string, hidden: boolean) {
  return setRowHidden("paint", pieceId, hidden);
}
