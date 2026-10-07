-- Calendar metadata is admin-only. OAuth secrets live in Vault and are exposed
-- solely to the service role through the narrow RPC below.
create extension if not exists supabase_vault with schema vault;

alter table public.enquiries add column event_end_time time;
alter table public.business_settings
  add column business_timezone text not null default 'Africa/Lusaka' check (length(business_timezone) between 3 and 80),
  add column default_event_duration_minutes integer not null default 180 check (default_event_duration_minutes between 15 and 1440),
  add column calendar_reminders_minutes integer[] not null default array[10080,1440,120]
    check (cardinality(calendar_reminders_minutes) between 0 and 5);
grant select (business_timezone,default_event_duration_minutes,calendar_reminders_minutes)
 on public.business_settings to anon,authenticated;

create table public.google_calendar_connections (
 id uuid primary key default gen_random_uuid(),
 singleton boolean not null default true unique check(singleton),
 connected_by uuid references public.profiles(id) on delete set null,
 google_account_email text not null check(length(google_account_email)<=254),
 selected_calendar_id text,
 selected_calendar_name text,
 sync_enabled boolean not null default false,
 refresh_secret_id uuid not null,
 connected_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 last_successful_sync_at timestamptz,
 last_sync_error text
);
alter table public.google_calendar_connections enable row level security;
revoke all on public.google_calendar_connections from anon, authenticated;
grant select (id,connected_by,google_account_email,selected_calendar_id,selected_calendar_name,sync_enabled,connected_at,updated_at,last_successful_sync_at,last_sync_error)
 on public.google_calendar_connections to authenticated;
create policy google_connection_admin_read on public.google_calendar_connections
 for select to authenticated using ((select private.is_admin()));
create trigger google_connection_updated before update on public.google_calendar_connections
 for each row execute function private.touch_updated_at();

create table public.google_oauth_states (
 state_hash text primary key, admin_id uuid not null references public.profiles(id) on delete cascade,
 pkce_verifier text not null, expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
alter table public.google_oauth_states enable row level security;
revoke all on public.google_oauth_states from anon, authenticated;

create table public.event_calendar_syncs (
 id uuid primary key default gen_random_uuid(),
 enquiry_id uuid not null unique references public.enquiries(id) on delete cascade,
 calendar_connection_id uuid references public.google_calendar_connections(id) on delete set null,
 calendar_id text,
 google_event_id text,
 google_event_url text,
 sync_status text not null default 'PENDING' check(sync_status in ('PENDING','SYNCED','FAILED','DISABLED','CANCELLED')),
 last_synced_at timestamptz,
 last_error text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index event_calendar_remote_unique on public.event_calendar_syncs(calendar_id,google_event_id)
 where google_event_id is not null;
create index event_calendar_pending on public.event_calendar_syncs(updated_at) where sync_status in ('PENDING','FAILED');
alter table public.event_calendar_syncs enable row level security;
revoke all on public.event_calendar_syncs from anon, authenticated;
grant select on public.event_calendar_syncs to authenticated;
create policy event_calendar_admin_read on public.event_calendar_syncs
 for select to authenticated using ((select private.is_admin()));

create function private.queue_calendar_move() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.selected_calendar_id is distinct from new.selected_calendar_id and new.selected_calendar_id is not null then
   update public.event_calendar_syncs set sync_status='PENDING',updated_at=now()
   where google_event_id is not null and calendar_id is distinct from new.selected_calendar_id;
 end if;
 return new;
end $$;
revoke all on function private.queue_calendar_move() from public,anon,authenticated;
create trigger google_connection_move after update of selected_calendar_id on public.google_calendar_connections
 for each row execute function private.queue_calendar_move();

create table public.google_calendar_audit (
 id uuid primary key default gen_random_uuid(),
 event_type text not null check(event_type in ('CALENDAR_CONNECTED','CALENDAR_DISCONNECTED','EVENT_SYNCED','EVENT_SYNC_FAILED','EVENT_UPDATED','EVENT_CANCELLED','SYNC_RETRIED')),
 enquiry_id uuid references public.enquiries(id) on delete set null,
 created_at timestamptz not null default now()
);
alter table public.google_calendar_audit enable row level security;
revoke all on public.google_calendar_audit from anon,authenticated;
grant select on public.google_calendar_audit to authenticated;
create policy google_calendar_audit_admin_read on public.google_calendar_audit
 for select to authenticated using ((select private.is_admin()));

-- The booking transaction only queues work. Google failures cannot roll it back.
create function private.queue_calendar_sync() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('CONFIRMED','COMPLETED','CANCELLED') and
   (tg_op='INSERT' or old.status is distinct from new.status or old.customer_name is distinct from new.customer_name
    or old.event_type is distinct from new.event_type or old.custom_event_type is distinct from new.custom_event_type
    or old.event_date is distinct from new.event_date or old.event_time is distinct from new.event_time
    or old.event_end_time is distinct from new.event_end_time or old.location is distinct from new.location
    or old.venue_name is distinct from new.venue_name or old.guest_count is distinct from new.guest_count) then
   insert into public.event_calendar_syncs(enquiry_id,sync_status) values(new.id,'PENDING')
   on conflict(enquiry_id) do update set sync_status='PENDING',updated_at=now();
 end if;
 return new;
end $$;
revoke all on function private.queue_calendar_sync() from public,anon,authenticated;
create trigger enquiries_queue_calendar after update on public.enquiries
 for each row execute function private.queue_calendar_sync();

-- Service-role-only Vault bridge; no credential material is in client-readable tables.
create function public.calendar_vault_secret(p_id uuid) returns text language plpgsql security definer set search_path='' as $$
declare result text;
begin
 if current_setting('request.jwt.claim.role',true) <> 'service_role' then raise exception 'Unavailable'; end if;
 select decrypted_secret into result from vault.decrypted_secrets where id=p_id;
 return result;
end $$;
create function public.calendar_vault_create(p_secret text) returns uuid language plpgsql security definer set search_path='' as $$
begin
 if current_setting('request.jwt.claim.role',true) <> 'service_role' then raise exception 'Unavailable'; end if;
 return vault.create_secret(p_secret);
end $$;
create function public.calendar_vault_delete(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if current_setting('request.jwt.claim.role',true) <> 'service_role' then raise exception 'Unavailable'; end if;
 delete from vault.secrets where id=p_id;
end $$;
revoke all on function public.calendar_vault_secret(uuid), public.calendar_vault_create(text), public.calendar_vault_delete(uuid) from public,anon,authenticated;
grant execute on function public.calendar_vault_secret(uuid), public.calendar_vault_create(text), public.calendar_vault_delete(uuid) to service_role;
