import Skeleton from "@/components/Skeleton";
import { PAINT_H, PAINT_W } from "@/lib/paint";

// The Wall's shape while it loads: the header, then the wall itself at its real size, with lines of writing in
// different lengths and tilts, the pinned note first.
const LINES = [
  ["w-[260px]", "h-12", "-rotate-2"],
  ["w-[150px]", "h-7", "rotate-1"],
  ["w-[210px]", "h-9", "-rotate-1"],
  ["w-[120px]", "h-6", "rotate-2"],
  ["w-[180px]", "h-8", "rotate-[-3deg]"],
  ["w-[240px]", "h-10", "rotate-1"],
  ["w-[110px]", "h-7", "-rotate-2"],
  ["w-[190px]", "h-8", "rotate-[3deg]"],
  ["w-[140px]", "h-6", "-rotate-1"],
  ["w-[220px]", "h-9", "rotate-2"],
];

export default function GuestbookLoading() {
  return (
    <section className="flex flex-col gap-6 sm:gap-8" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col items-center">
        <Skeleton className="h-8 w-40 sm:h-9" />
        <Skeleton className="mb-[2.5px] mt-[10.5px] h-4 w-36 sm:mb-[3.25px] sm:mt-[11.25px]" />
        <div className="mt-3.5 flex gap-2">
          <Skeleton className="h-[27px] w-20 rounded-full" />
          <Skeleton className="h-[27px] w-24 rounded-full" />
          <Skeleton className="h-[27px] w-24 rounded-full" />
        </div>
      </div>
      <div
        className="relative left-1/2 w-[min(1280px,calc(100vw-2rem))] -translate-x-1/2 rounded-3xl bg-[var(--wall)]"
        style={{ minHeight: `calc(min(1280px, 100vw - 2rem) * ${PAINT_H / PAINT_W})` }}
      >
        <div className="flex flex-wrap items-center justify-center gap-x-[18px] gap-y-4 px-3.5 py-6 sm:gap-x-[30px] sm:gap-y-3.5 sm:px-8 sm:py-10">
          {LINES.map(([w, h, tilt], i) => (
            <Skeleton key={i} className={`${w} ${h} ${tilt} max-w-full rounded-lg`} />
          ))}
        </div>
      </div>
    </section>
  );
}
