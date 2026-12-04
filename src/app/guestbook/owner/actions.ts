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

/** Hides a note from the Wall, or brings it back. Nothing is ever deleted. */
export async function setHidden(noteId: string, hidden: boolean): Promise<{ error?: string; success?: true }> {
  if (!(await isOwner())) return { error: "Only the owner can do that." };
  if (typeof noteId !== "string" || !NOTE_ID.test(noteId) || typeof hidden !== "boolean") {
    return { error: "Couldn't find that note." };
  }
  const { error } = await supabaseAdmin
    .from("guestbook")
    .update({ hidden_at: hidden ? new Date().toISOString() : null })
    .eq("id", noteId);
  if (error?.code === "42703" || error?.code === "PGRST204") {
    return { error: "Run supabase/2026-12-04-wall-owner.sql first." };
  }
  if (error) {
    console.error("Error hiding note:", error);
    return { error: "Couldn't change that note." };
  }
  revalidatePath("/guestbook");
  revalidatePath(PAGE);
  return { success: true };
}
