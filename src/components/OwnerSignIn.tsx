"use client";

import { useActionState } from "react";
import { signIn } from "@/app/guestbook/owner/actions";

/** The owner page's one field: the Wall owner key. */
export default function OwnerSignIn() {
  const [state, action, pending] = useActionState(signIn, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      <div>
        <label htmlFor="owner-key" className="mb-1 block text-[13px] font-medium text-foreground">Owner key</label>
        <input
          id="owner-key" name="key" type="password" required autoComplete="current-password" autoFocus
          className="min-h-[44px] w-full rounded-xl bg-panel px-3 py-2.5 text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
        />
      </div>
      {state?.error && <p role="alert" className="text-[13px] text-red-500 dark:text-red-400">{state.error}</p>}
      <button
        type="submit" disabled={pending}
        className="h-11 rounded-full bg-foreground px-5 text-[14px] font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
