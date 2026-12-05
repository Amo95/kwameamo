// The Wall is split into boards of 30 notes. Board 1 is always the first 30 notes ever left, so board numbers and
// links never change; a new board starts when the last one is full.

export const BOARD_SIZE = 30;

/** Which board to show. Anything but a whole number from 1 to the last board opens the newest board. */
export function boardFor(total: number, requested: string | string[] | undefined) {
  const boards = Math.max(1, Math.ceil(total / BOARD_SIZE));
  const asked = typeof requested === "string" && /^[1-9]\d*$/.test(requested) ? Number(requested) : NaN;
  const board = asked <= boards ? asked : boards;
  return { board, boards, offset: (board - 1) * BOARD_SIZE };
}

/** A board's rows as shown: each hidden note becomes `blank(row)` in its place, so no note moves, on the board or to
 * another board, and paint stays on the note it was drawn on. The owner sees them all. */
export function onBoard<T extends { hidden_at?: string | null }, B>(rows: T[], includeHidden: boolean, blank: (row: T) => B): (T | B)[] {
  return includeHidden ? rows : rows.map((r) => (r.hidden_at ? blank(r) : r));
}

/** What an empty board says: "be the first" only when nothing on the whole Wall shows, null when the board has notes.
 * A board can be empty while the Wall is not, when the owner hid every note on it. */
export function emptyWallText(onThisBoard: number, shown: number): string | null {
  if (shown === 0) return "No notes from visitors yet. Be the first to leave one.";
  return onThisBoard === 0 ? "Nothing showing on this board. Older notes are on the boards before it." : null;
}

/** The board numbers for the index: all of them up to 7, past that the first, the last and the current one's
 * neighbours, with a "gap" wherever numbers are skipped. Empty when there is only one board. */
export function boardLinks(board: number, boards: number): (number | "gap")[] {
  if (boards === 1) return [];
  const shown = Array.from({ length: boards }, (_, i) => i + 1).filter(
    (n) => boards <= 7 || n === 1 || n === boards || Math.abs(n - board) <= 1,
  );
  return shown.flatMap((n, i) => (i > 0 && n - shown[i - 1] > 1 ? ["gap" as const, n] : [n]));
}
