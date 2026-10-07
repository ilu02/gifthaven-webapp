-- pg_net is non-relocatable. Supabase's approved move is drop/recreate; refuse
-- to discard queued HTTP calls if this migration is applied later elsewhere.
do $$ begin
  if exists (select 1 from net.http_request_queue) then
    raise exception 'Drain pg_net request queue before relocating the extension';
  end if;
end $$;
create schema if not exists extensions;
drop extension pg_net;
create extension pg_net with schema extensions;
