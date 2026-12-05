import Skeleton from "@/components/Skeleton";

// The home page's shape while it loads: the poster hero (same sizes as HomeHero, so nothing jumps), then the sections.
// Travel and Gym aren't drawn: they show only once the owner adds to them.

const GUIDE = "pointer-events-none absolute left-1/2 h-px w-[100vw] -translate-x-1/2 bg-border";
const NAME = "h-[clamp(36px,12.6vw,50.4px)] sm:h-[57.6px] md:h-[68.4px]";

function Heading() {
  return <Skeleton className="h-3 w-16" />;
}

function Rows({ count }: { count: number }) {
  return (
    <div className="mt-3 flex flex-col gap-1.5 overflow-hidden rounded-3xl">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 bg-panel px-5 py-4">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

export default function HomeLoading() {
  return (
    <section className="flex flex-col gap-10 sm:gap-12" aria-busy="true" aria-label="Loading">
      {/* Hero */}
      <div className="relative">
        <Skeleton className="absolute left-0 top-0 h-[76px] w-[84px] -rotate-6 rounded-sm sm:left-2 sm:h-[84px] sm:w-[104px]" />
        <div className="pt-[62px] sm:pt-[72px]">
          <div className="flex h-[33px] items-center justify-center sm:h-[39px]">
            <Skeleton className="h-5 w-16" />
          </div>
        </div>
        <div className="relative mt-1 py-2.5">
          <span aria-hidden="true" className={`${GUIDE} top-0`} />
          {/* One row per line of the name, as tall as the real line; three lines on phones, two from sm. */}
          <div className={`flex ${NAME} items-center justify-center`}>
            <Skeleton className="h-[78%] w-[52%] sm:w-[78%]" />
          </div>
          <div className={`flex ${NAME} items-center justify-center`}>
            <Skeleton className="h-[78%] w-[60%] sm:w-[26%]" />
          </div>
          <div className={`flex ${NAME} items-center justify-center sm:hidden`}>
            <Skeleton className="h-[78%] w-[38%]" />
          </div>
          <span aria-hidden="true" className={`${GUIDE} bottom-0`} />
        </div>
        <div className="flex h-[36px] items-center justify-end pr-4 pt-1.5 sm:h-[42px] sm:pr-10">
          <Skeleton className="h-5 w-44" />
        </div>
        <div className="mt-2 flex flex-col items-center gap-2 py-1">
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-4 w-24 min-[428px]:hidden" />
        </div>
        <div className="mt-4 flex flex-col items-center gap-2.5 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-4 sm:gap-y-2">
          <Skeleton className="h-7 w-48 rounded-full" />
          <span className="flex gap-x-[18px] sm:gap-x-4">
            <Skeleton className="my-[2.5px] h-4 w-10" />
            <Skeleton className="my-[2.5px] h-4 w-12" />
            <Skeleton className="my-[2.5px] h-4 w-14" />
          </span>
        </div>
        {/* The collage: the three pieces that are always there, placed like the real ones. A pile on phones. */}
        <div className="relative mx-auto mt-[22px] h-[208px] max-w-[330px] sm:hidden">
          <Skeleton className="absolute left-0 top-[14px] h-[113px] w-[min(188px,60%)] -rotate-[2.5deg] rounded-[14px]" />
          <Skeleton className="absolute right-0 top-0 h-[94px] w-[min(150px,45%)] rotate-2 rounded-[14px]" />
          <Skeleton className="absolute left-[17%] top-[120px] h-[80px] w-[min(210px,72%)] -rotate-1 rounded-[14px]" />
        </div>
        <div className="mt-6 hidden overflow-hidden pb-10 pt-4 sm:block sm:max-[900px]:-mx-6 sm:max-[900px]:px-6">
          <div className="flex w-max items-start min-[900px]:mx-auto">
            <Skeleton className="h-[113px] w-[214px] shrink-0 translate-y-[22px] -rotate-2 rounded-[14px]" />
            <Skeleton className="-ml-4 h-[94px] w-[196px] shrink-0 rotate-[1.5deg] rounded-[14px]" />
            <Skeleton className="-ml-4 h-[92px] w-[172px] shrink-0 translate-y-[36px] -rotate-1 rounded-[14px]" />
          </div>
        </div>
      </div>

      {/* Now */}
      <div>
        <Heading />
        {["w-full", "w-11/12", "w-full", "w-2/3"].map((w, i) => (
          <Skeleton key={i} className={`mt-3.5 h-4 ${w}`} />
        ))}
        {["w-full", "w-5/6", "w-1/2"].map((w, i) => (
          <Skeleton key={i} className={`mt-3.5 h-4 ${w} ${i === 0 ? "mt-6" : ""}`} />
        ))}
      </div>

      {/* Work */}
      <div>
        <Heading />
        <Rows count={3} />
      </div>

      {/* GitHub */}
      <div>
        <div className="flex items-center justify-between gap-4">
          <Heading />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="mt-3 flex gap-7">
          <div>
            <Skeleton className="h-6 w-28" />
            <Skeleton className="mt-[5px] h-3.5 w-36" />
          </div>
          <div>
            <Skeleton className="h-6 w-20" />
            <Skeleton className="mt-[5px] h-3.5 w-14" />
          </div>
        </div>
        <Skeleton className="mt-4 h-[72px] w-full sm:h-[100px]" />
      </div>

      {/* Writing */}
      <div>
        <Heading />
        <Rows count={3} />
      </div>

      {/* Say hi */}
      <div className="rounded-[28px] bg-panel p-6 sm:p-8">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="mt-3 h-4 w-80 max-w-full" />
        <Skeleton className="mt-4 h-5 w-56" />
      </div>
    </section>
  );
}
