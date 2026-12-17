-- Customer capability links. Existing enquiry RLS remains unchanged.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create sequence private.enquiry_reference_sequence;
revoke all on sequence private.enquiry_reference_sequence from public, anon, authenticated;

alter table public.enquiries
  add column tracking_token text,
  add column tracking_token_created_at timestamptz,
  add column reference text;

-- 32 random bytes = 256 bits; the human reference is never an access credential.
with numbered as materialized (
  select id, nextval('private.enquiry_reference_sequence')::text as sequence_number
  from public.enquiries order by created_at, id
)
update public.enquiries as e
set tracking_token = encode(extensions.gen_random_bytes(32), 'hex'),
    tracking_token_created_at = now(),
    reference = 'GH-E-' || extract(year from e.created_at at time zone 'Africa/Lusaka')::text
      || '-' || lpad(n.sequence_number, greatest(6, length(n.sequence_number)), '0')
from numbered n where n.id = e.id;

alter table public.enquiries
  alter column tracking_token set not null,
  alter column tracking_token_created_at set not null,
  alter column reference set not null,
  add constraint enquiries_tracking_token_key unique (tracking_token),
  add constraint enquiries_reference_key unique (reference),
  add constraint enquiries_tracking_token_format check (tracking_token ~ '^[0-9a-f]{64}$');

create function private.enquiry_tracking_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_sequence text;
begin
  if tg_op = 'INSERT' then
    v_sequence := nextval('private.enquiry_reference_sequence')::text;
    -- greatest prevents truncation when the sequence reaches seven digits.
    new.reference := 'GH-E-' || extract(year from now() at time zone 'Africa/Lusaka')::text
      || '-' || lpad(v_sequence, greatest(6, length(v_sequence)), '0');
    new.tracking_token := encode(extensions.gen_random_bytes(32), 'hex');
    new.tracking_token_created_at := now();
  else
    if new.reference is distinct from old.reference then
      raise exception 'Enquiry reference cannot be changed';
    end if;
    if new.tracking_token is distinct from old.tracking_token then
      -- Even admin-originated rotation must use database entropy, not a chosen token.
      if not private.is_admin() then raise exception 'Admin access required'; end if;
      new.tracking_token := encode(extensions.gen_random_bytes(32), 'hex');
      new.tracking_token_created_at := now();
    else
      new.tracking_token_created_at := old.tracking_token_created_at;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.enquiry_tracking_fields() from public, anon, authenticated;
create trigger enquiry_tracking_fields before insert or update on public.enquiries
for each row execute function private.enquiry_tracking_fields();

create table public.customer_updates (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  message text not null check (char_length(trim(message)) between 1 and 4000),
  update_type text not null default 'GENERAL' check (char_length(trim(update_type)) between 1 and 80),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  visible_to_customer boolean not null default true
);
create index customer_updates_enquiry_created_idx on public.customer_updates(enquiry_id, created_at desc, id desc);
alter table public.customer_updates enable row level security;
revoke all on public.customer_updates from public, anon, authenticated;
grant select, insert, update, delete on public.customer_updates to authenticated;
grant all on public.customer_updates to service_role;
create policy customer_updates_admin_all on public.customer_updates for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create function private.customer_update_author()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  else
    -- Allow the FK's ON DELETE SET NULL when an author account is removed.
    if not (new.created_by is null and not exists (select 1 from public.profiles where id = old.created_by)) then
      new.created_by := old.created_by;
    end if;
    new.created_at := old.created_at;
    new.enquiry_id := old.enquiry_id;
  end if;
  return new;
end;
$$;
revoke all on function private.customer_update_author() from public, anon, authenticated;
create trigger customer_update_author before insert or update on public.customer_updates
for each row execute function private.customer_update_author();

create function private.rotate_tracking_token(p_enquiry_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_token text; v_created timestamptz;
begin
  if not private.is_admin() then raise exception 'Admin access required'; end if;
  update public.enquiries set tracking_token = encode(extensions.gen_random_bytes(32), 'hex')
  where id = p_enquiry_id
  returning tracking_token, tracking_token_created_at into v_token, v_created;
  if not found then raise exception 'Enquiry unavailable'; end if;
  return jsonb_build_object('tracking_token', v_token, 'tracking_token_created_at', v_created);
end;
$$;
create function public.regenerate_tracking_token(p_enquiry_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.rotate_tracking_token(p_enquiry_id);
$$;
revoke all on function private.rotate_tracking_token(uuid), public.regenerate_tracking_token(uuid) from public, anon, authenticated;
grant execute on function private.rotate_tracking_token(uuid), public.regenerate_tracking_token(uuid) to authenticated;

-- Only the Edge Function service role may call this projection. No public token
-- lookup or direct SELECT privilege is introduced. Internal notes are not read.
create function public.customer_tracking_snapshot(p_token text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'reference', e.reference,
    'eventType', case when e.event_type = 'Other' then e.custom_event_type else e.event_type end,
    'eventDate', e.event_date, 'eventTime', e.event_time,
    'location', e.location, 'guestCount', e.guest_count,
    'status', e.status,
    'updates', coalesce((
      select jsonb_agg(jsonb_build_object('id', u.id, 'type', u.update_type,
        'message', u.message, 'createdAt', u.created_at) order by u.created_at desc, u.id desc)
      from public.customer_updates u where u.enquiry_id = e.id and u.visible_to_customer
    ), '[]'::jsonb)
  ) from public.enquiries e
  where p_token ~ '^[0-9a-f]{64}$' and e.tracking_token = p_token;
$$;
revoke all on function public.customer_tracking_snapshot(text) from public, anon, authenticated;
grant execute on function public.customer_tracking_snapshot(text) to service_role;
grant select on public.enquiries to service_role;
grant select on public.profiles to service_role;

-- Private notification audit, with an atomic unique claim per saved update.
-- ACCEPTED means the email provider accepted the request, not delivery to inbox.
-- UNKNOWN means a timeout/ambiguous result: do not automatically send again.
create table public.customer_update_deliveries (
  update_id uuid primary key references public.customer_updates(id) on delete cascade,
  channel text not null default 'EMAIL' check (channel = 'EMAIL'),
  status text not null default 'PENDING' check (status in ('PENDING', 'ACCEPTED', 'FAILED', 'UNKNOWN')),
  provider_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.customer_update_deliveries enable row level security;
revoke all on public.customer_update_deliveries from public, anon, authenticated;
grant all on public.customer_update_deliveries to service_role;
grant select on public.customer_update_deliveries to authenticated;
create policy customer_update_deliveries_admin_read on public.customer_update_deliveries for select to authenticated
using ((select private.is_admin()));
create trigger customer_update_deliveries_updated_at before update on public.customer_update_deliveries
for each row execute function private.touch_updated_at();

-- Preserve the existing validated transactional submission and image capability.
create or replace function private.create_enquiry(p_request jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_token uuid;
  v_tracking_token text;
  v_reference text;
  v_service_ids uuid[];
  v_selected_count integer;
begin
  if jsonb_typeof(p_request) is distinct from 'object' then
    raise exception 'Invalid enquiry';
  end if;
  if octet_length(p_request::text) > 12000 then
    raise exception 'Enquiry is too large';
  end if;

  if jsonb_typeof(p_request->'service_ids') is distinct from 'array' then
    raise exception 'Select at least one service';
  end if;
  select count(*), array_agg(distinct value::uuid)
    into v_selected_count, v_service_ids
    from jsonb_array_elements_text(p_request->'service_ids') as ids(value);
  if v_selected_count < 1 or v_selected_count > 12
     or cardinality(v_service_ids) <> v_selected_count
     or (select count(*) from public.services where id = any(v_service_ids) and active) <> v_selected_count then
    raise exception 'Invalid service selection';
  end if;

  if (p_request->>'event_date')::date < current_date then
    raise exception 'Event date must not be in the past';
  end if;

  insert into public.enquiries (
    customer_name, email, phone, whatsapp, event_type, custom_event_type,
    event_date, event_time, location, venue_name, venue_type, guest_count,
    budget, style, custom_style, colours, notes
  ) values (
    trim(p_request->>'customer_name'), nullif(lower(trim(p_request->>'email')), ''),
    trim(p_request->>'phone'), nullif(trim(p_request->>'whatsapp'), ''),
    p_request->>'event_type', nullif(trim(p_request->>'custom_event_type'), ''),
    (p_request->>'event_date')::date,
    nullif(p_request->>'event_time', '')::time, trim(p_request->>'location'),
    nullif(trim(p_request->>'venue_name'), ''), nullif(p_request->>'venue_type', ''),
    nullif(p_request->>'guest_count', '')::integer, nullif(p_request->>'budget', ''),
    nullif(p_request->>'style', ''), nullif(trim(p_request->>'custom_style'), ''),
    nullif(trim(p_request->>'colours'), ''),
    nullif(trim(p_request->>'notes'), '')
  ) returning id, upload_token, tracking_token, reference into v_id, v_token, v_tracking_token, v_reference;

  insert into public.enquiry_services (enquiry_id, service_id, submission_token)
  select v_id, unnest(v_service_ids), v_token;

  return jsonb_build_object('enquiry_id', v_id, 'upload_token', v_token,
    'tracking_token', v_tracking_token, 'reference', v_reference);
end;
$$;
