"use client";

import { useEffect, useRef } from "react";
import type { Tool } from "@/lib/paint";
import { INK_NAMES, NOTE_COLOURS, inkFor } from "@/lib/wall-style";

const ICON = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function SprayIcon({ size = 20 }: { size?: number }) {
  return (
    <svg {...ICON} width={size} height={size} aria-hidden="true">
      <rect x="7" y="9" width="8" height="13" rx="2" />
      <path d="M9 9V6h4v3M13 4h2M17 3.5h.01M19 5h.01M17 6.5h.01M20 2.5h.01" />
    </svg>
  );
}

/** What the pointer does on the paint area: paint with a tool, or move along the wall (touch screens only). */
export type PaintMode = Tool | "move";

const TOOLS: { tool: PaintMode; label: string; icon: React.ReactNode }[] = [
  { tool: "spray", label: "Spray", icon: <SprayIcon /> },
  {
    tool: "pen",
    label: "Pen",
    icon: (
      <svg {...ICON} aria-hidden="true">
        <path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" />
      </svg>
    ),
  },
  {
    tool: "move",
    label: "Move",
    icon: (
      <svg {...ICON} aria-hidden="true">
        <path d="M18 11V6a2 2 0 00-4 0M14 10V4a2 2 0 00-4 0v2M10 10.5V6a2 2 0 00-4 0v8" />
        <path d="M18 8a2 2 0 114 0v6a8 8 0 01-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 012.8-2.8L7 15" />
      </svg>
    ),
  },
];

const BUTTON = "grid h-10 min-w-[34px] place-items-center rounded-full px-1 text-[13px] font-medium text-foreground transition-colors hover:bg-panel disabled:opacity-40 disabled:hover:bg-transparent sm:h-11 sm:min-w-11 sm:px-3";
// Move is only for touch screens, where a finger on the paint area can't also scroll; a mouse scrolls with its wheel.
const MOVE_BUTTON = BUTTON.replace(/^grid /, "hidden pointer-coarse:grid ");

type Props = {
  tool: PaintMode;
  ink: string;
  canUndo: boolean;
  saving: boolean;
  full: boolean;
  error: string;
  onTool: (tool: PaintMode) => void;
  onInk: (ink: string) => void;
  onUndo: () => void;
  onCancel: () => void;
  onDone: () => void;
};

/** The floating paint toolbar: tools, then inks, then actions. Done is the main action; the rest are neutral. */
export default function PaintToolbar({ tool, ink, canUndo, saving, full, error, onTool, onInk, onUndo, onCancel, onDone }: Props) {
  const first = useRef<HTMLButtonElement>(null);
  // Keyboard users land in the toolbar when paint mode opens.
  useEffect(() => first.current?.focus(), []);

  return (
    // Full width only to centre the pill: the strip either side lets the pointer through to the paint area.
    <div className="pointer-events-none fixed inset-x-0 bottom-3.5 z-50 flex flex-col items-center gap-2 px-2 sm:bottom-5">
      {(error || full) && (
        <p
          role={error ? "alert" : "status"}
          className={`pointer-events-auto rounded-full px-3.5 py-1.5 text-[12.5px] shadow-md ${error ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200" : "bg-background text-muted ring-1 ring-black/10 dark:ring-white/15"}`}
        >
          {error || "This piece is full. Press Done to put it up."}
        </p>
      )}
      <div
        role="toolbar"
        aria-label="Paint"
        className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center rounded-full max-[374px]:rounded-[26px] bg-background p-1 shadow-[0_6px_24px_rgba(0,0,0,0.16)] ring-1 ring-black/10 dark:ring-white/15 sm:gap-1.5 sm:p-1.5"
      >
        {TOOLS.map((t) => (
          <button
            key={t.tool}
            ref={t.tool === tool ? first : undefined}
            type="button"
            aria-pressed={t.tool === tool}
            aria-label={t.label}
            title={t.label}
            onClick={() => onTool(t.tool)}
            className={`${t.tool === "move" ? MOVE_BUTTON : BUTTON} ${t.tool === tool ? "bg-panel shadow-[inset_0_0_0_1.5px_currentColor]" : ""}`}
          >
            {t.icon}
          </button>
        ))}
        <span aria-hidden="true" className="mx-1 h-6 w-px sm:mx-0.5 bg-border dark:bg-white/15" />
        <div role="radiogroup" aria-label="Ink" className="flex items-center sm:gap-1.5">
          {NOTE_COLOURS.map((c) => (
            <label key={c} className="relative grid h-10 w-[22px] cursor-pointer place-items-center sm:h-11 sm:w-8">
              <input
                type="radio"
                name="paint-ink"
                value={c}
                checked={ink === c}
                onChange={() => onInk(c)}
                aria-label={INK_NAMES[c]}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="h-5 w-5 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)] peer-checked:ring-2 peer-checked:ring-foreground peer-checked:ring-offset-2 peer-checked:ring-offset-background peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-foreground sm:h-7 sm:w-7"
                style={{ backgroundColor: inkFor(c) }}
              />
            </label>
          ))}
        </div>
        {/* Under 375px the toolbar no longer fits one row: Undo, Cancel and Done go on a second. */}
        <span aria-hidden="true" className="hidden basis-full max-[374px]:block" />
        <span aria-hidden="true" className="mx-0.5 h-6 w-px bg-border max-[374px]:hidden dark:bg-white/15" />
        <button type="button" onClick={onUndo} disabled={!canUndo || saving} aria-label="Undo" title="Undo" className={BUTTON}>
          <svg {...ICON} className="sm:hidden" aria-hidden="true">
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h10.5a5.5 5.5 0 010 11H11" />
          </svg>
          <span className="hidden sm:inline">Undo</span>
        </button>
        <button type="button" onClick={onCancel} disabled={saving} aria-label="Cancel" title="Cancel" className={BUTTON}>
          <svg {...ICON} className="sm:hidden" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
          <span className="hidden sm:inline">Cancel</span>
        </button>
        <button
          type="button"
          onClick={onDone}
          aria-busy={saving}
          disabled={!canUndo || saving}
          className="h-10 rounded-full bg-foreground px-3 text-[13px] font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50 sm:h-11 sm:px-5"
        >
          {/* Phones keep the word Done while saving, so the toolbar never rewraps; the button dims instead. */}
          {saving ? (
            <>
              <span className="sm:hidden">Done</span>
              <span className="hidden sm:inline">Saving…</span>
            </>
          ) : (
            "Done"
          )}
        </button>
      </div>
    </div>
  );
}
