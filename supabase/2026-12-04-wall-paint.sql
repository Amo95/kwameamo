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

-- Saves one piece, unless this visitor has already saved `per_hour` pieces in the last hour. Returns 'ok', 'limit' or
-- 'exists' (that id is already taken; nothing is overwritten).
create or replace function public.add_wall_paint(p_id uuid, p_board integer, p_strokes jsonb, p_ip_hash text, p_per_hour integer)
returns text
language plpgsql
set search_path = public
as $$
begin
  if p_ip_hash is not null then
    -- One save at a time per visitor, held until this one commits, so a burst of requests can't all count zero.
    perform pg_advisory_xact_lock(hashtext('wall_paint:' || p_ip_hash));
    if (select count(*) from wall_paint where ip_hash = p_ip_hash and created_at >= now() - interval '1 hour') >= p_per_hour then
      return 'limit';
    end if;
  end if;
  insert into wall_paint (id, board, strokes, ip_hash) values (p_id, p_board, p_strokes, p_ip_hash);
  return 'ok';
exception when unique_violation then
  return 'exists';
end;
$$;
-- Only the server calls it.
revoke all on function public.add_wall_paint(uuid, integer, jsonb, text, integer) from public, anon, authenticated;
grant execute on function public.add_wall_paint(uuid, integer, jsonb, text, integer) to service_role;
