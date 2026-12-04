import type { ReactNode } from "react";
import { HANDS, hand as caveat } from "@/lib/fonts";
import { PINNED_STYLE, inkFor, wallStyle, type Corner, type Deco } from "@/lib/wall-style";

// Hand-drawn boxes and circles come from uneven corner radii.
const DECO: Record<Deco, string> = {
  none: "",
  box: "border-[2.5px] border-current px-3 py-1 [border-radius:255px_14px_225px_14px/14px_225px_14px_255px]",
  circle: "border-[2.5px] border-current px-[18px] py-2 [border-radius:50%_46%_52%_48%/58%_50%_52%_44%]",
  underline: "underline decoration-[2.5px] underline-offset-[6px]",
  wavy: "underline decoration-wavy decoration-2 underline-offset-[7px]",
};

const CORNER: Record<Corner, string> = {
  tl: "-left-5 -top-4 -rotate-[8deg]",
  tr: "-right-5 -top-4 rotate-[8deg]",
  bl: "-left-5 -bottom-3 rotate-[8deg]",
  br: "-right-5 -bottom-3 -rotate-[8deg]",
};

/**
 * One message written straight on the Wall: its hand, size, tilt and decoration come from the name and message, its
 * ink from the colour picked. `stickers` (the reactions) sit on one corner.
 */
export default function WallWriting({
  colour,
  message,
  name,
  date,
  pinned = false,
  stickers,
}: {
  colour: string;
  message: string;
  name: string;
  date?: string;
  pinned?: boolean;
  stickers?: ReactNode;
}) {
  const style = pinned ? PINNED_STYLE : wallStyle(name, message);
  const font = HANDS[style.hand];
  const wide = style.hand === "apple" || style.hand === "salt";

  return (
    // With stickers it takes focus, so a tap or Tab shows the reactions not yet used.
    <article
      tabIndex={stickers ? 0 : undefined}
      className="group/wall relative flex max-w-[min(290px,100%)] flex-col items-start rounded-lg outline-offset-4 focus-visible:outline-2"
      style={{ color: inkFor(colour), rotate: `${style.rotate}deg`, translate: `0 ${style.nudge}px` }}
      title={date}
    >
      <p
        className={`${font.className} ${DECO[style.deco]} ${style.hand === "marker" ? "uppercase tracking-[0.02em]" : ""} ${
          wide ? "leading-[1.5]" : "leading-[1.05]"
        } [overflow-wrap:anywhere]`}
        style={{ fontSize: style.size }}
      >
        {message}
      </p>
      <p className={`${caveat.className} ml-2.5 mt-0.5 text-[17px] opacity-[0.62]`}>
        ~ {name}
        {pinned && ", pinned"}
      </p>
      {stickers && <div className={`absolute flex items-center gap-1.5 ${CORNER[style.corner]}`}>{stickers}</div>}
    </article>
  );
}
