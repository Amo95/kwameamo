"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addNote } from "@/app/guestbook/actions";
import WallWriting, { MIST } from "@/components/WallWriting";
import { HANDS as FONTS, hand as caveat } from "@/lib/fonts";
import {
  DECO_NAMES,
  HAND_NAMES,
  MISTY,
  NOTE_COLOURS,
  inkFor,
  tileWord,
  type Deco,
  type Hand,
} from "@/lib/wall-style";

const MAX = 100;
// The stored colour names predate the inks, so name each swatch by the ink it writes in.
const INK_NAMES: Record<(typeof NOTE_COLOURS)[number], string> = {
  yellow: "Black",
  pink: "Red",
  blue: "Blue",
  green: "Green",
  purple: "Purple",
};

const HAND_KEYS = Object.keys(HAND_NAMES) as Hand[];
const DECO_KEYS = Object.keys(DECO_NAMES) as Deco[];

// Each decoration chip draws a tiny "ab" in that decoration.
const DECO_SAMPLE: Record<Deco, string> = {
  none: "",
  box: "border-[1.5px] border-current px-1.5 [border-radius:6px_2px_6px_2px]",
  circle: "border-[1.5px] border-current px-2 rounded-[50%]",
  underline: "underline underline-offset-[3px]",
  wavy: "underline decoration-wavy underline-offset-[3px]",
};

// Tile word sizes in px: "Akwaaba" fits every tile at its narrowest; longer words end in "…".
const TILE_SIZE: Record<Hand, number> = { marker: 13, caveat: 22, gloria: 15, apple: 11, salt: 11, tag: 19, spray: 14 };

const pick =<T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const randomColour = () => pick(NOTE_COLOURS);
const randomHand = () => pick(HAND_KEYS);

// A picker option: a hidden native radio (so Tab and the arrow keys work) with a styled label. The label is `relative`
// so the radio scrolls with the dialog and focus scrolls to the right place.
const OPTION = "sr-only peer";
const CHOICE =
  "rounded-[14px] bg-panel text-foreground transition-colors peer-checked:bg-background peer-checked:shadow-[inset_0_0_0_2px_var(--color-foreground)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground";

interface AddNoteModalProps {
  onClose: () => void;
}

/** Write a note and see it as it will look on the Wall. */
export default function AddNoteModal({ onClose }: AddNoteModalProps) {
  const [colour, setColour] = useState<string>(randomColour);
  // A random hand to start, so notes from visitors who never touch the picker still vary.
  const [hand, setHand] = useState<Hand>(randomHand);
  const [deco, setDeco] = useState<Deco>("none");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const formData = new FormData(e.currentTarget);
    formData.set("colour", colour);
    formData.set("hand", hand);
    formData.set("deco", deco);
    startTransition(async () => {
      const result = await addNote(formData);
      if (result?.error) setError(result.error);
      else {
        // New notes land on the newest board, so leave an older one to see it.
        if (new URLSearchParams(window.location.search).has("board")) router.push("/guestbook");
        onClose();
      }
    });
  };

  const field =
    "min-h-[44px] w-full rounded-xl bg-panel px-3 py-2.5 text-[14px] text-foreground placeholder-muted focus:outline-none focus:ring-2 focus:ring-foreground/20";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm max-sm:items-end max-sm:p-0"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-note-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-background p-5 shadow-xl sm:p-6 max-sm:rounded-b-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="add-note-title" className="text-lg font-semibold text-foreground sm:text-xl">Leave a note</h2>
            <p className="mt-0.5 text-[13.5px] text-muted">Short and kind. It shows up on the Wall straight away.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-panel hover:text-foreground"
            aria-label="Close"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_240px]">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label htmlFor="name" className="mb-1 block text-[13px] font-medium text-foreground">Your name</label>
              <input
                type="text" id="name" name="name" required maxLength={30} autoFocus
                value={name} onChange={(e) => setName(e.target.value)}
                className={field} placeholder="Esi"
              />
            </div>

            <div>
              <label htmlFor="message" className="mb-1 block text-[13px] font-medium text-foreground">Message</label>
              <textarea
                id="message" name="message" required maxLength={MAX} rows={3}
                value={message} onChange={(e) => setMessage(e.target.value)}
                className={`${field} resize-none`} placeholder="Say hi, leave a tip…"
              />
              <p className="mt-1 flex justify-between text-[11.5px] text-muted">
                <span>Up to {MAX} characters</span>
                <span aria-live="polite">{MAX - message.length} left</span>
              </p>
            </div>

            <fieldset>
              <legend className="mb-2 flex w-full justify-between text-[13px] font-medium text-foreground">
                Hand <span className="font-normal text-muted">{HAND_NAMES[hand]}</span>
              </legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {HAND_KEYS.map((h) => (
                  <label key={h} className="relative">
                    <input
                      type="radio" name="hand-choice" value={h} className={OPTION}
                      checked={hand === h} onChange={() => setHand(h)}
                    />
                    <span className={`${CHOICE} relative grid h-16 place-items-center overflow-hidden px-1.5 pb-3`}>
                      <span
                        aria-hidden="true"
                        className={`${FONTS[h].className} max-w-full truncate leading-[1.3] ${h === "marker" ? "uppercase" : ""} ${
                          MISTY.has(h) ? MIST : ""
                        }`}
                        style={{ fontSize: TILE_SIZE[h], color: hand === h ? inkFor(colour) : undefined }}
                      >
                        {tileWord(message)}
                      </span>
                      <span className="absolute bottom-1 text-[10px] font-medium text-muted">{HAND_NAMES[h]}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 flex w-full justify-between text-[13px] font-medium text-foreground">
                Decoration <span className="font-normal text-muted">{DECO_NAMES[deco]}</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {DECO_KEYS.map((d) => (
                  <label key={d} className="relative">
                    <input
                      type="radio" name="deco-choice" value={d} className={OPTION}
                      checked={deco === d} onChange={() => setDeco(d)}
                    />
                    <span className={`${CHOICE} grid h-11 w-[52px] place-items-center rounded-xl`}>
                      <span className="sr-only">{DECO_NAMES[d]}</span>
                      {d === "none" ? (
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <circle cx="12" cy="12" r="9" />
                          <line x1="5.6" y1="18.4" x2="18.4" y2="5.6" />
                        </svg>
                      ) : (
                        <span aria-hidden="true" className={`${caveat.className} text-[18px] font-semibold leading-none ${DECO_SAMPLE[d]}`}>
                          ab
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <span className="mb-2 block text-[13px] font-medium text-foreground">Ink</span>
              <div className="flex gap-2" role="group" aria-label="Ink colour">
                {NOTE_COLOURS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColour(c)}
                    aria-pressed={colour === c}
                    aria-label={INK_NAMES[c]}
                    className={`h-9 w-9 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)] transition-transform ${colour === c ? "scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-background" : "hover:scale-105"}`}
                    style={{ backgroundColor: inkFor(c) }}
                  />
                ))}
              </div>
            </div>

            {error && <p className="text-[13px] text-red-500 dark:text-red-400" role="alert">{error}</p>}

            <button
              type="submit"
              disabled={isPending}
              className="mt-1 h-11 rounded-full bg-foreground px-5 text-[14px] font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isPending ? "Writing…" : "Write it on the Wall"}
            </button>
          </form>

          <div className="max-sm:order-first">
            <p className="mb-3 text-center text-[12px] text-muted">How it will look</p>
            <div className="grid min-h-[160px] place-items-center rounded-2xl bg-[var(--wall)] p-6">
              <WallWriting
                colour={colour}
                message={message.trim() || "Your note…"}
                name={name.trim() || "Your name"}
                hand={hand}
                deco={deco}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
