-- The Wall: paint. Each row is one piece a visitor painted, saved when they pressed Done.
-- Run once in the Supabase SQL Editor, BEFORE deploying the code that uses it. Safe to run twice.

-- The id is made in the painter's browser, so the spray dots they saw are the ones everyone gets.
-- strokes: [{ "tool": "pen" | "spray", "ink": colour name, "points": [x, y, x, y, ...] }], checked by the server.
create table if not exists public.wall_paint (
  id uuid primary key,
  board integer not null,
  strokes jsonb not null,
  created_at timestamptz not null default now(),
  -- A keyed hash of the painter's IP, only to limit pieces per visitor. Never the IP itself.
  ip_hash text,
  -- Set when the owner hides the piece; null means it shows. Nothing is deleted.
  hidden_at timestamptz
);
create index if not exists wall_paint_board_created_at on public.wall_paint (board, created_at desc);
create index if not exists wall_paint_ip_hash_created_at on public.wall_paint (ip_hash, created_at);

-- Row level security with no policies: the public anon key can neither read nor write it. Only the server (service
-- role) does.
alter table public.wall_paint enable row level security;
