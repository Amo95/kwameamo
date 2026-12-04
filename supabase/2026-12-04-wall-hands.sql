-- The Wall: the hand and decoration a visitor picks for their note.
-- Run once in the Supabase SQL Editor, BEFORE deploying the code that uses it. Safe to run twice.

-- Null means the Wall picks from the name and message, as it does for every note written before this.
-- No check constraint: only the server writes these, and it saves only hands and decorations it knows.
alter table public.guestbook add column if not exists hand text;
alter table public.guestbook add column if not exists deco text;
