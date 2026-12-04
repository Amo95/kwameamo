-- The Wall: notes the owner hides from the owner page.
-- Run once in the Supabase SQL Editor, BEFORE deploying the code that uses it. Safe to run twice.

-- Null means the note shows. Hiding sets the time and Restore sets it back to null: nothing is ever deleted.
alter table public.guestbook add column if not exists hidden_at timestamptz;
