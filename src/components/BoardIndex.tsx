import Link from "next/link";
import { hand } from "@/lib/fonts";
import { boardLinks } from "@/lib/boards";

const LINK = "grid min-h-11 min-w-9 place-items-center px-1 transition-colors hover:text-foreground sm:px-2";

/** The boards, written along the wall's bottom edge; the open one circled in chalk. Hidden with only one board. */
export default function BoardIndex({ board, boards, base = "/guestbook" }: { board: number; boards: number; base?: string }) {
  const links = boardLinks(board, boards);
  if (!links.length) return null;
  const href = (n: number) => `${base}?board=${n}`;

  return (
    <nav aria-label="Boards" className={`${hand.className} flex flex-wrap items-center justify-center gap-x-0.5 px-2 pb-5 sm:gap-x-1 sm:px-4 text-[22px] text-muted`}>
      {board > 1 && (
        <Link href={href(board - 1)} className={LINK}>
          ‹<span className="max-sm:sr-only"> older</span>
        </Link>
      )}
      {links.map((n, i) =>
        n === "gap" ? (
          <span key={`gap-${i}`} aria-hidden="true" className="px-1">
            …
          </span>
        ) : (
          <Link
            key={n}
            href={href(n)}
            aria-current={n === board ? "page" : undefined}
            aria-label={`Board ${n}`}
            className={
              n === board
                ? "grid min-h-11 min-w-9 sm:min-w-11 place-items-center font-semibold text-foreground"
                : `${LINK} sm:min-w-11`
            }
          >
            {n === board ? (
              <span className="border-2 border-current px-2.5 [border-radius:50%_46%_52%_48%/58%_50%_52%_44%]">{n}</span>
            ) : (
              n
            )}
          </Link>
        ),
      )}
      {board < boards && (
        <Link href={href(board + 1)} className={LINK}>
          <span className="max-sm:sr-only">newer </span>›
        </Link>
      )}
    </nav>
  );
}
