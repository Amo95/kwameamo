import type { Metadata } from "next";
import BoardIndex from "@/components/BoardIndex";
import OwnerSignIn from "@/components/OwnerSignIn";
import OwnerToggle from "@/components/OwnerToggle";
import { ownerKeyUsable } from "@/lib/owner";
import { isOwner } from "@/lib/owner-session";
import { readBoard } from "@/lib/wall-data";
import { signOut } from "./actions";

export const metadata: Metadata = { title: "Owner - The Wall", robots: { index: false, follow: false } };

const CARD = "mx-auto w-full max-w-xl rounded-3xl border border-border p-5 sm:p-6";

/** Only for the owner: hide or restore notes on the Wall. Not linked from anywhere. */
export default async function OwnerPage({ searchParams }: { searchParams: Promise<{ board?: string | string[] }> }) {
  if (!ownerKeyUsable(process.env.WALL_OWNER_KEY)) {
    return (
      <section className={CARD}>
        <h1 className="text-lg font-semibold text-foreground">Owner</h1>
        <p className="mt-1 text-[14px] text-muted">
          Owner mode is off. Set WALL_OWNER_KEY (32 characters or more) where the site runs.
        </p>
      </section>
    );
  }

  if (!(await isOwner())) {
    return (
      <section className={`${CARD} max-w-sm`}>
        <h1 className="text-lg font-semibold text-foreground">Owner</h1>
        <p className="mb-4 mt-1 text-[14px] text-muted">Type the Wall owner key once on this computer.</p>
        <OwnerSignIn />
      </section>
    );
  }

  const { notes, board, boards, total, shown, hiddenReady } = await readBoard((await searchParams).board, true);
  const hidden = notes.filter((n) => n.hidden_at).length;

  return (
    <section className={CARD}>
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-lg font-semibold text-foreground">The Wall, board {board}</h1>
        <form action={signOut}>
          <button className="h-9 rounded-full bg-panel px-4 text-[13px] font-medium text-foreground transition-colors hover:bg-panel-2">
            Sign out
          </button>
        </form>
      </div>
      <p className="mt-1 text-[13.5px] text-muted">
        {notes.length - hidden} showing, {hidden} hidden on this board. {shown} of {total} notes show on the Wall.
      </p>
      {!hiddenReady && (
        <p className="mt-3 rounded-xl bg-panel px-3 py-2 text-[13px] text-foreground">
          Run supabase/2026-12-04-wall-owner.sql in Supabase before hiding notes.
        </p>
      )}

      <ul className="mt-4">
        {notes.map((note) => (
          <li key={note.id} className="flex items-center gap-4 border-t border-border py-3">
            <div className={`min-w-0 flex-1 ${note.hidden_at ? "opacity-50" : ""}`}>
              <p className="text-[14px] text-foreground [overflow-wrap:anywhere]">
                &ldquo;{note.message}&rdquo; <span className="text-muted">~ {note.name}</span>
                {note.hidden_at && (
                  <span className="ml-1.5 rounded-full bg-red-50 px-2 py-0.5 text-[11px] text-red-700 dark:bg-red-950 dark:text-red-300">
                    Hidden
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                {new Date(note.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
            <OwnerToggle noteId={note.id} hidden={Boolean(note.hidden_at)} />
          </li>
        ))}
      </ul>
      <div className="mt-2">
        <BoardIndex board={board} boards={boards} base="/guestbook/owner" />
      </div>
    </section>
  );
}
