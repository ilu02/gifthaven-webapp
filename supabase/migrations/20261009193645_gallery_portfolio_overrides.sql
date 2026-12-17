-- Editorial metadata for the bundled portfolio images. No private data is stored here.
create table public.portfolio_photo_overrides (
  photo_id text primary key,
  title text not null check (length(btrim(title)) between 1 and 120),
  category text not null check (length(btrim(category)) between 1 and 80),
  description text not null check (length(btrim(description)) between 1 and 500),
  updated_at timestamptz not null default now()
);

create trigger portfolio_photo_overrides_updated_at before update on public.portfolio_photo_overrides
for each row execute function private.touch_updated_at();

alter table public.portfolio_photo_overrides enable row level security;

create policy portfolio_photo_overrides_public_read on public.portfolio_photo_overrides
for select to anon, authenticated using (true);
create policy portfolio_photo_overrides_admin_insert on public.portfolio_photo_overrides
for insert to authenticated with check ((select private.is_admin()));
create policy portfolio_photo_overrides_admin_update on public.portfolio_photo_overrides
for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

revoke all on public.portfolio_photo_overrides from anon, authenticated;
grant select on public.portfolio_photo_overrides to anon, authenticated;
grant insert (photo_id, title, category, description), update (photo_id, title, category, description)
on public.portfolio_photo_overrides to authenticated;
