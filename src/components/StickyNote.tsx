"use client";

import { useState, useSyncExternalStore } from "react";
import type { GuestbookNote } from "@/lib/supabase";
import { REACTIONS, readReacted, stickerOrder, toggleReacted, type ReactionKey, type Reacted } from "@/lib/reactions";
import { reactToNote } from "@/app/guestbook/actions";
import WallWriting from "@/components/WallWriting";
import { hand } from "@/lib/fonts";

// What this browser reacted with lives in localStorage; every note re-reads it when it changes.
const KEY = "wall-reactions";
const LEGACY = "liked-notes";
const listeners = new Set<() => void>();
let cache: { raw: string | null; legacy: string | null; value: Reacted } | null = null;

function read(): Reacted {
  try {
    const raw = localStorage.getItem(KEY), legacy = localStorage.getItem(LEGACY);
    if (!cache || cache.raw !== raw || cache.legacy !== legacy) cache = { raw, legacy, value: readReacted(raw, legacy) };
    return cache.value;
  } catch {
    return {};
  }
}

function save(next: Reacted) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    localStorage.removeItem(LEGACY);
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const EMPTY: Reacted = {};

export default function StickyNote({ note }: { note: GuestbookNote }) {
  const reacted = useSyncExternalStore(subscribe, read, () => EMPTY);
  const mine = reacted[note.id] ?? [];
  const [counts, setCounts] = useState<Record<ReactionKey, number>>({
    wave: note.waves ?? 0,
    heart: note.likes ?? 0,
    fire: note.fires ?? 0,
  });
  const [busy, setBusy] = useState<ReactionKey | null>(null);

  const react = async (key: ReactionKey) => {
    if (busy) return;
    const on = !mine.includes(key);
    // Show it at once, then settle on the server's count, or undo if it failed.
    setBusy(key);
    save(toggleReacted(read(), note.id, key, on));
    setCounts((c) => ({ ...c, [key]: Math.max(c[key] + (on ? 1 : -1), 0) }));
    const result = await reactToNote(note.id, key, on);
    if ("count" in result && typeof result.count === "number") {
      const count = result.count;
      setCounts((c) => ({ ...c, [key]: count }));
    } else {
      save(toggleReacted(read(), note.id, key, !on));
      setCounts((c) => ({ ...c, [key]: Math.max(c[key] + (on ? -1 : 1), 0) }));
    }
    setBusy(null);
  };

  const date = new Date(note.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <WallWriting
      colour={note.colour}
      message={note.message}
      name={note.name}
      hand={note.hand}
      deco={note.deco}
      date={date}
      stickers={stickerOrder(counts, mine).map((key) => {
        const r = REACTIONS.find((x) => x.key === key)!;
        const pressed = mine.includes(r.key);
        const count = counts[r.key];
        // Used reactions are always stuck on; the rest show faded while the message is hovered, focused or tapped.
        const hidden = count === 0 && !pressed;
        return (
          <button
            key={r.key}
            type="button"
            onClick={() => react(r.key)}
            aria-pressed={pressed}
            aria-label={`${r.label}, ${count}`}
            className={`${hand.className} relative flex items-center gap-0.5 text-[16px] font-semibold tabular-nums transition-opacity duration-150 after:absolute after:-inset-2 after:content-[''] active:scale-95 motion-reduce:transition-none ${
              hidden
                ? "pointer-events-none opacity-0 focus-visible:opacity-100 group-hover/wall:pointer-events-auto group-hover/wall:opacity-45 group-focus-within/wall:pointer-events-auto group-focus-within/wall:opacity-45"
                : ""
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid h-7 w-7 place-items-center rounded-full bg-white text-[15px] shadow-[0_2px_5px_rgba(0,0,0,0.18)] dark:bg-panel-2 ${
                pressed ? "ring-2 ring-current" : ""
              }`}
            >
              {r.emoji}
            </span>
            {count > 0 && count}
          </button>
        );
      })}
    />
  );
}
