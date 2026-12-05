import Link from "next/link";
import { hand } from "@/lib/hand-font";
import type { NewestNote } from "@/lib/wall-data";
import HeroCollage, { type HeroGitHub } from "@/components/HeroCollage";

const QUIET_LINK = "text-muted transition-colors hover:text-foreground";
// A hairline across the whole window, above and below the name: what's left of the poster's grid.
const GUIDE = "pointer-events-none absolute left-1/2 h-px w-[100vw] -translate-x-1/2 bg-border";

/** The top of the home page: a poster with the name huge, handwriting, a sticky note and a collage. */
export default function HomeHero({ badgeText, github, note }: { badgeText: string; github: HeroGitHub | null; note: NewestNote | null }) {
  return (
    <header className="relative">
      <Link
        href="/guestbook"
        className={`${hand.className} absolute left-0 top-0 z-20 flex h-[76px] w-[84px] -rotate-6 items-start bg-[var(--sticky)] px-[9px] py-2.5 text-[16px] font-semibold leading-[1.05] text-[var(--sticky-ink)] shadow-[0_10px_22px_rgba(0,0,0,0.14)] transition-transform hover:-rotate-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:left-2 sm:h-[84px] sm:w-[104px] sm:px-3 sm:py-3.5 sm:text-[19px]`}
      >
        Say hi on the Wall &rarr;
      </Link>

      <p aria-hidden="true" className={`${hand.className} pt-[62px] text-center text-[22px] font-semibold sm:pt-[72px] sm:text-[26px]`}>
        Hi, I&apos;m
      </p>
      <div className="relative mt-1">
        <span aria-hidden="true" className={`${GUIDE} top-0`} />
        <h1 className="py-2.5 text-center text-[clamp(40px,14vw,56px)] font-black uppercase leading-[0.9] tracking-[-0.045em] text-foreground sm:text-[64px] md:text-[76px]">
          <span className="block sm:inline">James</span> <span className="block sm:inline">Kwame</span>{" "}
          <span className="block sm:inline">Amo</span>
        </h1>
        <span aria-hidden="true" className={`${GUIDE} bottom-0`} />
      </div>
      <p className="sr-only">Backend Software Engineer</p>
      <p aria-hidden="true" className={`${hand.className} pr-4 pt-1.5 text-right text-[20px] font-semibold text-[var(--ink-pink)] sm:pr-10 sm:text-[24px]`}>
        backend engineer, Accra
      </p>
      <p className="mx-auto mt-2 max-w-xl text-center text-[15px] leading-relaxed text-muted">
        Building scalable systems in fintech and investment banking.
      </p>
      {/* On phones the location sits on its own line and the three links share the next, so none is left alone. */}
      <div className="mt-4 flex flex-col items-center gap-2.5 text-[13.5px] sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-4 sm:gap-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-panel px-3 py-1 text-muted">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-500" />
          Accra, Ghana · {badgeText}
        </span>
        <span className="flex gap-x-[18px] sm:gap-x-4">
          <Link href="mailto:kwame.amo.james@gmail.com" className={QUIET_LINK}>Email</Link>
          <Link href="https://github.com/amo95" target="_blank" rel="noopener noreferrer" className={QUIET_LINK}>GitHub</Link>
          <Link href="https://linkedin.com/in/james-amo" target="_blank" rel="noopener noreferrer" className={QUIET_LINK}>LinkedIn</Link>
        </span>
      </div>

      <HeroCollage github={github} note={note} />
    </header>
  );
}
