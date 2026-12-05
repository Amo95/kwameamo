"use client";

import { useState, useTransition } from "react";
import { setHidden, setPaintHidden } from "@/app/guestbook/owner/actions";

/** Hide or Restore for one note or piece of paint on the owner page. */
export default function OwnerToggle({ id, hidden, kind }: { id: string; hidden: boolean; kind: "note" | "paint" }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const action = kind === "paint" ? setPaintHidden : setHidden;

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button" disabled={pending}
        onClick={() => start(async () => setError((await action(id, !hidden)).error ?? ""))}
        className="h-9 rounded-full bg-panel px-4 text-[13px] font-medium text-foreground transition-colors hover:bg-panel-2 disabled:opacity-50"
      >
        {hidden ? "Restore" : "Hide"}
      </button>
      {error && <p role="alert" className="max-w-[12rem] text-right text-[12px] text-red-500 dark:text-red-400">{error}</p>}
    </div>
  );
}
