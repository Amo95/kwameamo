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

// From 640px each card sits a little off the line and tilted, overlapping the one before it, like pieces pinned to a
// board. On phones the cards make a small pile that fits the screen instead: `phone` places each one in it.
function Piece({ href, label, width, y, tilt, phone, className = "", children }: {
  href: string;
  label: string;
  width: number;
  y: number;
  tilt: number;
  phone: string;
  className?: string;
  children: ReactNode;
}) {
  const style = { "--w": `${width}px`, "--y": `${y}px`, "--t": `${tilt}deg` } as CSSProperties;
  return (
    <Link
      href={href}
      aria-label={label}
      style={style}
      className={`${CARD} sm:w-[var(--w)] sm:translate-y-[var(--y)] sm:rotate-[var(--t)] sm:-ml-4 sm:first:ml-0 ${phone} ${className}`}
    >
      {children}
    </Link>
  );
}

const LEVEL = { NONE: "none", FIRST_QUARTILE: "first_quartile", SECOND_QUARTILE: "second_quartile", THIRD_QUARTILE: "third_quartile", FOURTH_QUARTILE: "fourth_quartile" } as const;

function Strip({ weeks, currentWeek }: Omit<HeroGitHub, "totalContributions">) {
  return (
    // 18 weeks from 640px; phones show the last 12, so the card fits in the pile.
    <div aria-hidden="true" className="mt-2 grid grid-flow-col grid-cols-[repeat(12,7px)] grid-rows-7 gap-[2px] sm:grid-cols-[repeat(18,7px)]">
      {stripWeeks(weeks, currentWeek).map((week, col) => {
        const cell = `size-[7px] rounded-[2px] [grid-column:var(--m)] sm:[grid-column:var(--c)] ${col < 6 ? "max-sm:hidden" : ""}`;
        const place = { "--c": col + 1, "--m": col - 5 } as CSSProperties;
        return week
          ? week.contributionDays.map((day) => (
              <i
                key={day.date}
                className={cell}
                style={{ ...place, gridRow: new Date(day.date).getUTCDay() + 1, background: `var(--color-contrib-${LEVEL[day.contributionLevel]})` }}
              />
            ))
          : <i key={`empty-${col}`} className={`${cell} bg-[var(--color-contrib-none)]`} style={{ ...place, gridRow: 7 }} />;
      })}
    </div>
  );
}

/** Real pieces of the work and the life, pinned under the name. A piece whose data is missing doesn't show. */
export default function HeroCollage({ github, note }: { github: HeroGitHub | null; note: NewestNote | null }) {
  const trip = TRAVEL[0];
  const lift = LIFTS[0];
  return (
    <div
      // Phones: a pile that fits the screen. 640 to 899px: a row that scrolls sideways inside itself, edge to edge.
      // From 900px: one centred group, a little wider than the page column.
      className={`relative mt-[22px] ${note ? "h-[208px]" : "h-[136px]"} sm:mt-6 sm:h-auto sm:pb-10 sm:pt-4 sm:max-[900px]:-mx-6 sm:max-[900px]:overflow-x-auto sm:max-[900px]:px-6 sm:max-[900px]:[scrollbar-width:none] min-[900px]:left-1/2 min-[900px]:w-[830px] min-[900px]:-translate-x-1/2`}
    >
      <div className="relative mx-auto h-full max-w-[330px] sm:flex sm:w-max sm:max-w-none sm:items-start min-[900px]:mx-auto">
        <Piece href="/projects" label="OnCall, one of my projects" width={214} y={22} tilt={-2} phone="max-sm:absolute max-sm:left-0 max-sm:top-[14px] max-sm:w-[min(188px,60%)] max-sm:-rotate-[2.5deg]">
          <b className="font-semibold">OnCall</b> <span className="text-muted">incident #142</span>
          <span className="mt-2 block rounded-[9px] bg-red-500/10 px-2.5 py-[7px] text-red-700 dark:text-red-300">Paged Ama by SMS, 2G</span>
          <span className="mt-1.5 block rounded-[9px] bg-panel-2 px-2.5 py-[7px]">
            Acknowledged in 48s <span className="text-green-600 dark:text-green-400">&#10003;</span>
          </span>
        </Piece>

        {github && (
          <Piece href="#github" label={`GitHub: ${github.totalContributions.toLocaleString("en-US")} contributions this year`} width={196} y={0} tilt={1.5} phone="max-sm:absolute max-sm:right-0 max-sm:top-0 max-sm:w-[min(150px,45%)] max-sm:rotate-2" className="z-10">
            <b className="font-semibold">GitHub</b>{" "}
            <span className="text-muted">
              {github.totalContributions.toLocaleString("en-US")}
              <span className="max-sm:hidden"> this year</span>
            </span>
            <Strip weeks={github.weeks} currentWeek={github.currentWeek} />
            <span aria-hidden="true" className={`${TILE} -bottom-14 -left-8 -rotate-[8deg]`}>&lt;/&gt;</span>
          </Piece>
        )}

        {note && (
          <Piece href="/guestbook" label={`The newest note on the Wall, from ${note.name}`} width={172} y={36} tilt={-1} phone="max-sm:absolute max-sm:left-[17%] max-sm:top-[120px] max-sm:w-[min(210px,72%)] max-sm:-rotate-1" className="z-20 bg-[var(--wall)]! px-3 py-3.5">
            <span className={`${hand.className} line-clamp-3 block break-words text-[22px] font-semibold leading-none`} style={{ color: inkFor(note.colour) }}>
              {note.message}
            </span>
            <span className={`${hand.className} mt-1 block truncate text-[15px] font-semibold text-muted`}>~ {note.name}, on the Wall</span>
            <span aria-hidden="true" className={`${TILE} -bottom-14 left-6 rotate-[7deg]`}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="7" y="9" width="8" height="13" rx="2" />
                <path d="M9 9V6h4v3M13 4h2M17 3.5h.01M19 5h.01M17 6.5h.01M20 2.5h.01" />
              </svg>
            </span>
          </Piece>
        )}

        {trip && (
          <Piece href="#travel" label={`Travel: ${trip.place}`} width={130} y={6} tilt={3} phone="max-sm:hidden" className="h-[150px] overflow-hidden p-0!">
            <Image src={trip.photo} alt="" fill sizes="130px" className="object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-2.5 pb-2 pt-6 text-[11px] text-white">
              {trip.place}
            </span>
          </Piece>
        )}

        {lift && (
          <Piece href="#gym" label={`Gym: ${lift.name}, ${lift.kg} kg`} width={136} y={70} tilt={-2} phone="max-sm:hidden">
            <span className="block truncate text-muted">{lift.name}</span>
            <span className="block text-[24px] font-extrabold tracking-[-0.03em]">{lift.kg} kg</span>
          </Piece>
        )}
      </div>
    </div>
  );
}
