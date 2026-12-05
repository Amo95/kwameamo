import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { BOARD_SIZE, boardFor, onBoard } from "@/lib/boards";
import { LOAD_PIECES, mergeOldestFirst, withinBudget, type PaintPiece } from "@/lib/paint";
import { blankFor, type Blank } from "@/lib/wall-style";
import type { GuestbookNote } from "@/lib/supabase";

// Reading the Wall, kept out of the "use server" file: server actions are public endpoints, and only the owner page may
// ask for hidden notes.

// Never "*": the row also holds ip_hash, which must not reach the page. Each migration adds columns, so until one has
// run, the read drops back to the columns that exist.
const COLUMN_SETS = [
  "id, name, message, colour, created_at, likes, waves, fires, avatar, hand, deco, hidden_at",
  // Before supabase/2026-12-04-wall-owner.sql has run: nothing is hidden.
  "id, name, message, colour, created_at, likes, waves, fires, avatar, hand, deco",
  // Before supabase/2026-12-04-wall-hands.sql has run.
  "id, name, message, colour, created_at, likes, waves, fires, avatar",
  // Before supabase/2026-11-14-wall-reactions.sql has run.
  "id, name, message, colour, created_at, likes",
];

type Board<N> = { notes: N[]; board: number; boards: number; total: number; shown: number; hiddenReady: boolean };

/**
 * One board of notes, oldest first, so a new note goes at the end and no note ever moves; and where the board sits
 * among the boards. Visitors get a blank in place of each hidden note, with nothing of what it said; the owner gets
 * every note. `total` counts every note, hidden or not, so boards never shift; `shown` counts the notes visitors see.
 * At most three counts and 30 rows.
 */
export async function readBoard(requested: string | string[] | undefined, includeHidden: true): Promise<Board<GuestbookNote>>;
export async function readBoard(requested: string | string[] | undefined, includeHidden: false): Promise<Board<GuestbookNote | Blank>>;
export async function readBoard(requested: string | string[] | undefined, includeHidden: boolean): Promise<Board<GuestbookNote | Blank>> {
  const { count, error: countError } = await supabaseAdmin.from("guestbook").select("id", { count: "exact", head: true });
  if (countError) {
    console.error("Error counting notes:", countError);
    return { notes: [], board: 1, boards: 1, total: 0, shown: 0, hiddenReady: false };
  }
  const total = count ?? 0;
  const { board, boards, offset } = boardFor(total, requested);

  // Oldest first, so board 1 is always the first notes ever left; the id breaks ties between equal times.
  const query = (columns: string) =>
    supabaseAdmin
      .from("guestbook")
      .select(columns)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + BOARD_SIZE - 1);
  let set = 0;
  let { data, error } = await query(COLUMN_SETS[set]);
  while (error?.code === "42703" && set < COLUMN_SETS.length - 1) ({ data, error } = await query(COLUMN_SETS[++set]));
  if (error) console.error("Error fetching notes:", error);
  const hiddenReady = !error && set === 0;

  let hidden = 0;
  if (hiddenReady) {
    const res = await supabaseAdmin.from("guestbook").select("id", { count: "exact", head: true }).not("hidden_at", "is", null);
    if (res.error) console.error("Error counting hidden notes:", res.error);
    else hidden = res.count ?? 0;
  }

  const notes = onBoard((data ?? []) as unknown as GuestbookNote[], includeHidden, blankFor);
  return { notes, board, boards, total, shown: total - hidden, hiddenReady };
}

export type NewestNote = Pick<GuestbookNote, "id" | "name" | "message" | "colour">;

/** The newest note visitors can see, across the whole Wall, for the home page. One row, never ip_hash. */
export async function newestNote(): Promise<NewestNote | null> {
  const query = (visibleOnly: boolean) => {
    const q = supabaseAdmin.from("guestbook").select("id, name, message, colour");
    return (visibleOnly ? q.is("hidden_at", null) : q).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1);
  };
  let { data, error } = await query(true);
  // Before supabase/2026-12-04-wall-owner.sql has run there is no hidden_at, and nothing is hidden.
  if (error?.code === "42703") ({ data, error } = await query(false));
  if (error) {
    console.error("Error reading the newest note:", error);
    return null;
  }
  return (data?.[0] as NewestNote | undefined) ?? null;
}

export type SavedPiece = PaintPiece & { created_at: string; hidden_at?: string | null };

// The newest pieces on a board, shown or hidden, newest first. Never ip_hash.
function newestPaint(board: number, hidden: boolean) {
  const query = supabaseAdmin
    .from("wall_paint")
    .select("id, strokes, created_at, hidden_at")
    .eq("board", board)
    .order("created_at", { ascending: false })
    .limit(LOAD_PIECES);
  return hidden ? query.not("hidden_at", "is", null) : query.is("hidden_at", null);
}

/**
 * A board's paint, oldest first so the newest is drawn on top. Visitors get the visible pieces that fit the load
 * budget. The owner gets every piece a visitor could be shown, plus the newest hidden ones, so hiding a flood never
 * pushes older visible pieces out of reach. `ready` is false before supabase/2026-12-04-wall-paint.sql has run.
 */
export async function readPaint(board: number, includeHidden: boolean): Promise<{ pieces: SavedPiece[]; ready: boolean }> {
  const [shown, hidden] = await Promise.all([newestPaint(board, false), includeHidden ? newestPaint(board, true) : null]);
  const error = shown.error ?? hidden?.error;
  // A missing table: Postgres says 42P01, PostgREST says PGRST205.
  if (error?.code === "42P01" || error?.code === "PGRST205") return { pieces: [], ready: false };
  if (error) {
    console.error("Error fetching paint:", error);
    return { pieces: [], ready: true };
  }
  const visible = (shown.data ?? []) as SavedPiece[];
  if (!includeHidden) return { pieces: withinBudget(visible), ready: true };
  return { pieces: mergeOldestFirst(visible, (hidden?.data ?? []) as SavedPiece[]), ready: true };
}

