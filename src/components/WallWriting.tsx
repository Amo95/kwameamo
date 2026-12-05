import type { ReactNode } from "react";
import { HANDS, hand as caveat } from "@/lib/fonts";
import { MISTY, PINNED_STYLE, inkFor, wallStyle, type Corner, type Deco } from "@/lib/wall-style";

// The graffiti hands' overspray: a soft halo in the ink colour. A shadow, not a filter, so it stays cheap on phones.
export const MIST = "[text-shadow:0_0_.08em_color-mix(in_srgb,currentColor_55%,transparent),0_0_.22em_color-mix(in_srgb,currentColor_22%,transparent)]";

// Hand-drawn boxes and circles come from uneven corner radii.
const DECO: Record<Deco, string> = {
  none: "",
  box: "border-[2.5px] border-current px-3 py-1 [border-radius:255px_14px_225px_14px/14px_225px_14px_255px]",
  circle: "border-[2.5px] border-current px-[18px] py-2 [border-radius:50%_46%_52%_48%/58%_50%_52%_44%]",
  underline: "underline decoration-[2.5px] underline-offset-[6px]",
  wavy: "underline decoration-wavy decoration-2 underline-offset-[7px]",
};

// Stickers stack down one side, overlapping only the edge of the writing; the side gets room so they stay on the wall.
const CORNER: Record<Corner, { stack: string; room: string }> = {
  tl: { stack: "right-[calc(100%-2.25rem)] -top-3 flex-col items-end -rotate-[8deg] [&>button]:flex-row-reverse", room: "pl-9" },
  tr: { stack: "left-[calc(100%-2.25rem)] -top-3 flex-col items-start rotate-[8deg]", room: "pr-9" },
  br: { stack: "left-[calc(100%-2.25rem)] top-3 flex-col items-start -rotate-[8deg]", room: "pr-9" },
};

/**
 * One message written straight on the Wall: its size and tilt come from the name and message, its hand and decoration
 * from the visitor's pick (or the name and message when there is none), its ink from the colour picked. `stickers`
 * (the reactions) sit on one corner.
 */
export default function WallWriting({
  colour,
  message,
  name,
  hand,
  deco,
  date,
  pinned = false,
  stickers,
}: {
  colour: string;
  message: string;
  name: string;
  hand?: string | null;
  deco?: string | null;
  date?: string;
  pinned?: boolean;
  stickers?: ReactNode;
}) {
  const style = pinned ? PINNED_STYLE : wallStyle(name, message, { hand, deco });
  const font = HANDS[style.hand];
  const wide = style.hand === "apple" || style.hand === "salt";

  return (
    // With stickers it takes focus, so a tap or Tab shows the reactions not yet used.
    <article
      tabIndex={stickers ? 0 : undefined}
      className={`group/wall relative flex flex-col items-start rounded-lg outline-offset-4 focus-visible:outline-2 ${
        // Every visitor note, the Add note preview included, keeps room for its sticker column, so it wraps the same
        // way everywhere and the column never hangs over the next row.
        pinned ? "max-w-[min(400px,100%)]" : `max-w-[min(290px,100%)] min-h-[5.75rem] ${CORNER[style.corner].room}`
      }`}
      style={{ color: inkFor(colour), rotate: `${style.rotate}deg`, translate: `0 ${style.nudge}px` }}
      title={date}
    >
      <p
        className={`${font.className} ${DECO[style.deco]} ${style.hand === "marker" ? "uppercase tracking-[0.02em]" : ""} ${
          wide ? "leading-[1.5]" : "leading-[1.05]"
        } ${MISTY.has(style.hand) ? MIST : ""} [overflow-wrap:anywhere]`}
        style={{ fontSize: style.size }}
      >
        {message}
      </p>
      <p className={`${caveat.className} ml-2.5 mt-0.5 text-[17px] opacity-[0.62] [overflow-wrap:anywhere]`}>
        ~ {name}
        {pinned && ", pinned"}
      </p>
      {stickers && <div className={`absolute flex gap-1 ${CORNER[style.corner].stack}`}>{stickers}</div>}
    </article>
  );
}
