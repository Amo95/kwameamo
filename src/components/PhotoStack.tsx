"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { hand } from "@/lib/hand-font";
import { loadsPhoto, rotate, swipeOutcome } from "@/lib/stack";

export type StackItem = { photo: string; title: string; subtitle: string };

// Where each card sits under the top one: a little lower and to the right, tilted. Past the third, cards wait hidden.
const BEHIND = [
  { translate: "0 0", rotate: "0deg" },
  { translate: "8px 6px", rotate: "4deg" },
  { translate: "16px 12px", rotate: "-3deg" },
];
const THROW_MS = 220;
const ARROW =
  "grid size-11 place-items-center rounded-full bg-panel text-[17px] text-foreground transition-colors hover:bg-panel-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Photo cards in a stack: drag the top one away (or use the arrows, or Left and Right) to see the next. */
export default function PhotoStack({ label, items }: { label: string; items: StackItem[] }) {
  const [order, setOrder] = useState(() => items.map((_, i) => i));
  const [moved, setMoved] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; dx: number; t: number; v: number } | null>(null);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const many = items.length > 1;
  // The top card's own offset from a drag or a throw, on top of its place in the stack.
  const offset = (transform: string, animate: boolean) => {
    const el = top.current;
    if (!el) return;
    el.style.transition = animate ? "" : "none";
    el.style.transform = transform;
  };
  // Every reorder first lets go of the top card's offset, so no card keeps one once it's no longer on top.
  const show = (by: 1 | -1) => {
    offset("", true);
    setOrder((o) => rotate(o, by));
    setMoved(true);
  };

  function next() {
    if (!many || busy.current) return;
    if (reducedMotion()) return show(1);
    busy.current = true;
    offset("translateX(-130%) rotate(-14deg)", true);
    timer.current = setTimeout(() => {
      show(1);
      busy.current = false;
    }, THROW_MS);
  }
  function prev() {
    if (!many || busy.current) return;
    show(-1);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!many || busy.current || drag.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (!top.current?.contains(e.target as Node)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, dx: 0, t: e.timeStamp, v: 0 };
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dt = e.timeStamp - d.t;
    if (dt > 0) d.v = (dx - d.dx) / dt;
    d.dx = dx;
    d.t = e.timeStamp;
    offset(reducedMotion() ? `translateX(${dx}px)` : `translateX(${dx}px) rotate(${dx / 18}deg)`, false);
  }
  function onPointerEnd(e: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    // A finger that stopped before lifting isn't a flick.
    const outcome = cancelled ? "stay" : swipeOutcome(d.dx, e.timeStamp - d.t > 100 ? 0 : d.v);
    if (outcome === "next") return next();
    if (outcome === "prev") return show(-1);
    offset("", true);
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowRight") next();
    else if (e.key === "ArrowLeft") prev();
    else return;
    e.preventDefault();
  }

  const current = items[order[0]];
  return (
    <div>
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={many ? 0 : undefined}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => onPointerEnd(e, false)}
        onPointerCancel={(e) => onPointerEnd(e, true)}
        onLostPointerCapture={(e) => onPointerEnd(e, true)}
        className="relative mx-auto aspect-[4/5] w-full max-w-[340px] touch-pan-y select-none rounded-[22px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
      >
        {items.map((item, i) => {
          const at = order.indexOf(i);
          const place = BEHIND[Math.min(at, BEHIND.length - 1)];
          return (
            <div
              key={item.photo + i}
              ref={at === 0 ? top : undefined}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${items.length}`}
              aria-hidden={at === 0 ? undefined : true}
              style={{ zIndex: items.length - at, translate: place.translate, rotate: place.rotate, opacity: at < BEHIND.length ? 1 : 0 }}
              className={`absolute inset-0 bottom-3 right-4 overflow-hidden rounded-[22px] bg-panel shadow-[0_12px_30px_rgba(0,0,0,0.18)] transition-[transform,translate,rotate,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${at === 0 && many ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"}`}
            >
              {loadsPhoto(at, items.length) && (
                <Image src={item.photo} alt="" fill sizes="(max-width: 640px) 80vw, 340px" draggable={false} className="object-cover" />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent px-4 pb-3.5 pt-12 text-white">
                <p className="text-[15px] font-semibold leading-tight">{item.title}</p>
                <p className="mt-0.5 text-[12.5px] opacity-90">{item.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>

      <p aria-live="polite" className="sr-only">
        {moved ? `${current.title}, ${current.subtitle}. ${order[0] + 1} of ${items.length}.` : ""}
      </p>

      {many && (
        <>
          <p aria-hidden="true" className={`${hand.className} mt-2 text-center text-[19px] font-semibold text-muted`}>
            swipe to see the next one
          </p>
          <div className="mt-2 flex justify-center gap-2.5">
            <button type="button" onClick={prev} aria-label="Previous photo" className={ARROW}>&larr;</button>
            <button type="button" onClick={next} aria-label="Next photo" className={ARROW}>&rarr;</button>
          </div>
        </>
      )}
    </div>
  );
}
