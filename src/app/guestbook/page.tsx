import type { Metadata } from "next";
import StickyNote from "@/components/StickyNote";
import WallWriting from "@/components/WallWriting";
import AddNoteButton from "@/components/AddNoteButton";
import BoardIndex from "@/components/BoardIndex";
import PaintWall from "@/components/PaintWall";
import { readPaint } from "@/lib/wall-data";
import { emptyWallText } from "@/lib/boards";
import { isBlank } from "@/lib/wall-style";
import { hand } from "@/lib/hand-font";
import type { GuestbookNote } from "@/lib/supabase";
import { getNotes } from "./actions";

export const metadata: Metadata = {
  title: "The Wall - James Kwame Amo",
  description: "Leave a note, say hi.",
};

export default async function GuestbookPage({ searchParams }: { searchParams: Promise<{ board?: string | string[] }> }) {
  // `shown` counts the notes visitors see; the owner's hidden notes still hold their place on the boards.
  const { notes: places, board, boards, shown: total } = await getNotes((await searchParams).board);
  const paint = await readPaint(board, false);
  const notes = places.filter((n): n is GuestbookNote => !isBlank(n));
  const empty = emptyWallText(notes.length, total);
  const reactions = notes.reduce((sum, n) => sum + (n.likes ?? 0) + (n.waves ?? 0) + (n.fires ?? 0), 0);

  return (
    <>
      <section className="flex flex-col gap-6 sm:gap-8 animate-fade-in-up">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            The Wall
          </h1>
          <p className="mt-2 text-[14px] text-muted sm:text-[15px]">
            Leave a note, say hi{" "}
            <span role="img" aria-label="wave">
              👋
            </span>
          </p>
          {total > 0 && (
            <p className="mt-3.5 flex flex-wrap justify-center gap-2 text-[12.5px] text-muted">
              <span className="rounded-full bg-panel px-3 py-1">
                <b className="font-semibold text-foreground">{total.toLocaleString("en-US")}</b> {total === 1 ? "note" : "notes"}
              </span>
              <span className="rounded-full bg-panel px-3 py-1">
                <b className="font-semibold text-foreground">{reactions.toLocaleString("en-US")}</b> {reactions === 1 ? "reaction" : "reactions"}
              </span>
              <span className="rounded-full bg-panel px-3 py-1">
                {boards > 1 ? (
                  <>
                    Board <b className="font-semibold text-foreground">{board}</b> of {boards}
                  </>
                ) : (
                  "Oldest first"
                )}
              </span>
            </p>
          )}
        </div>

        {/* The wall: wider than the page column, up to 1280px, so it fills the screen. Messages wrap like words on a
            line, each in its own hand; my note stays first. The board's paint sits under the writing. The board is
            laid out the same on every screen, so nothing inside it may change with the screen's width. */}
        <PaintWall key={board} board={board} notes={notes.length} pieces={paint.pieces} ready={paint.ready}>
          <div className="flex flex-wrap items-center justify-center gap-x-[30px] gap-y-3.5 px-8 py-10">
            <WallWriting
              pinned
              colour="yellow"
              message="Thanks for stopping by. Say hi, leave a tip, or tell me what to build next."
              name="James"
            />
            {/* Oldest first, so a new note goes at the end and none ever moves; a hidden one leaves its space. */}
            {places.map((note) =>
              isBlank(note) ? (
                <div
                  key={note.id}
                  aria-hidden="true"
                  style={{ width: note.width, height: note.height, rotate: `${note.rotate}deg`, translate: `0 ${note.nudge}px` }}
                />
              ) : (
                <StickyNote key={note.id} note={note} />
              ),
            )}
          </div>
        </PaintWall>
        {/* Below the wall, at full size, so it stays readable and in view on a phone. */}
        <div className="-mt-3 flex flex-col items-center sm:-mt-5">
          <p aria-hidden="true" className={`${hand.className} text-[19px] text-muted min-[736px]:hidden`}>
            Swipe along the wall &rarr;
          </p>
          <BoardIndex board={board} boards={boards} />
        </div>
        {empty && <p className="text-center text-[14px] text-muted sm:text-[15px]">{empty}</p>}
      </section>

      {/* Outside the animated section, so its fixed position is relative to the viewport */}
      <AddNoteButton />
    </>
  );
}
