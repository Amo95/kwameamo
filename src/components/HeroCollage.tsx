import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { ContributionWeek } from "@/lib/github";
import { hand } from "@/lib/hand-font";
import { stripWeeks } from "@/lib/hero";
import { inkFor } from "@/lib/wall-style";
import type { NewestNote } from "@/lib/wall-data";
import { LIFTS, TRAVEL } from "@/content/life";

export type HeroGitHub = { totalContributions: number; weeks: ContributionWeek[]; currentWeek: number };

const CARD =
  "relative block shrink-0 rounded-[14px] bg-panel p-3 text-[11.5px] leading-snug text-foreground shadow-[0_8px_26px_rgba(0,0,0,0.10)] ring-1 ring-border transition-shadow hover:shadow-[0_12px_30px_rgba(0,0,0,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const TILE =
  "absolute hidden size-[58px] place-items-center rounded-2xl bg-background text-[20px] font-black shadow-[0_10px_24px_rgba(0,0,0,0.14)] ring-1 ring-border min-[900px]:grid";

// Each card sits a little off the line and tilted, overlapping the one before it, like pieces pinned to a board.
function Piece({ href, label, width, y, tilt, className = "", children }: {
  href: string;
  label: string;
  width: number;
  y: number;
  tilt: number;
  className?: string;
  children: ReactNode;
}) {
  const style: CSSProperties = { width, translate: `0 ${y}px`, rotate: `${tilt}deg` };
  return (
    <Link href={href} aria-label={label} style={style} className={`${CARD} -ml-4 first:ml-0 ${className}`}>
      {children}
    </Link>
  );
}

const LEVEL = { NONE: "none", FIRST_QUARTILE: "first_quartile", SECOND_QUARTILE: "second_quartile", THIRD_QUARTILE: "third_quartile", FOURTH_QUARTILE: "fourth_quartile" } as const;

function Strip({ weeks, currentWeek }: Omit<HeroGitHub, "totalContributions">) {
  return (
    <div aria-hidden="true" className="mt-2 grid grid-flow-col grid-rows-7 gap-[2px]" style={{ gridTemplateColumns: "repeat(18, 7px)" }}>
      {stripWeeks(weeks, currentWeek).map((week, col) =>
        week
          ? week.contributionDays.map((day) => (
              <i
                key={day.date}
                className="size-[7px] rounded-[2px]"
                style={{ gridColumn: col + 1, gridRow: new Date(day.date).getUTCDay() + 1, background: `var(--color-contrib-${LEVEL[day.contributionLevel]})` }}
              />
            ))
          : <i key={`empty-${col}`} className="size-[7px] rounded-[2px] bg-[var(--color-contrib-none)]" style={{ gridColumn: col + 1, gridRow: 7 }} />,
      )}
    </div>
  );
}

/** Real pieces of the work and the life, pinned under the name. A piece whose data is missing doesn't show. */
export default function HeroCollage({ github, note }: { github: HeroGitHub | null; note: NewestNote | null }) {
  const trip = TRAVEL[0];
  const lift = LIFTS[0];
  return (
    <div className="-mx-4 mt-6 overflow-x-auto px-4 pb-10 pt-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 min-[900px]:relative min-[900px]:left-1/2 min-[900px]:mx-0 min-[900px]:w-[830px] min-[900px]:-translate-x-1/2 min-[900px]:overflow-visible min-[900px]:px-0">
      <div className="flex w-max items-start min-[900px]:mx-auto">
        <Piece href="/projects" label="OnCall, one of my projects" width={214} y={22} tilt={-2}>
          <b className="font-semibold">OnCall</b> <span className="text-muted">incident #142</span>
          <span className="mt-2 block rounded-[9px] bg-red-500/10 px-2.5 py-[7px] text-red-700 dark:text-red-300">Paged Ama by SMS, 2G</span>
          <span className="mt-1.5 block rounded-[9px] bg-panel-2 px-2.5 py-[7px]">
            Acknowledged in 48s <span className="text-green-600 dark:text-green-400">&#10003;</span>
          </span>
        </Piece>

        {github && (
          <Piece href="#github" label={`GitHub: ${github.totalContributions.toLocaleString("en-US")} contributions this year`} width={196} y={0} tilt={1.5} className="z-10">
            <b className="font-semibold">GitHub</b>{" "}
            <span className="text-muted">{github.totalContributions.toLocaleString("en-US")} this year</span>
            <Strip weeks={github.weeks} currentWeek={github.currentWeek} />
            <span aria-hidden="true" className={`${TILE} -bottom-14 -left-8 -rotate-[8deg]`}>&lt;/&gt;</span>
          </Piece>
        )}

        {note && (
          <Piece href="/guestbook" label={`The newest note on the Wall, from ${note.name}`} width={172} y={36} tilt={-1} className="z-20 bg-[var(--wall)]! px-3 py-3.5">
            <span className={`${hand.className} line-clamp-3 block break-words text-[22px] font-semibold leading-none`} style={{ color: inkFor(note.colour) }}>
              {note.message}
            </span>
            <span className={`${hand.className} mt-1 block truncate text-[15px] font-semibold text-muted`}>~ {note.name}, on the Wall</span>
            <span aria-hidden="true" className={`${TILE} -bottom-16 -right-10 rotate-[7deg]`}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="7" y="9" width="8" height="13" rx="2" />
                <path d="M9 9V6h4v3M13 4h2M17 3.5h.01M19 5h.01M17 6.5h.01M20 2.5h.01" />
              </svg>
            </span>
          </Piece>
        )}

        {trip && (
          <Piece href="#travel" label={`Travel: ${trip.place}`} width={130} y={6} tilt={3} className="h-[150px] overflow-hidden p-0!">
            <Image src={trip.photo} alt="" fill sizes="130px" className="object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-2.5 pb-2 pt-6 text-[11px] text-white">
              {trip.place}
            </span>
          </Piece>
        )}

        {lift && (
          <Piece href="#gym" label={`Gym: ${lift.name}, ${lift.kg} kg`} width={136} y={70} tilt={-2}>
            <span className="block truncate text-muted">{lift.name}</span>
            <span className="block text-[24px] font-extrabold tracking-[-0.03em]">{lift.kg} kg</span>
          </Piece>
        )}
      </div>
    </div>
  );
}
