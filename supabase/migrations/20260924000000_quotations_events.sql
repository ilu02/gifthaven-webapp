-- GiftHeaven quotations and confirmed-event workflow.
-- Customer access is exclusively through token-checked Edge Functions.

create sequence public.quotation_number_seq;

create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null unique references public.enquiries(id) on delete cascade,
  quote_number text not null unique,
  status text not null default 'DRAFT' check (status in ('DRAFT','SENT','VIEWED','ACCEPTED','DECLINED','EXPIRED','CANCELLED')),
  currency text not null default 'ZMW' check (currency = 'ZMW'),
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  customer_note text check (customer_note is null or char_length(customer_note) <= 3000),
  terms text check (terms is null or char_length(terms) <= 5000),
  valid_until date,
  public_token text unique check (public_token is null or public_token ~ '^[0-9a-f]{64}$'),
  created_by uuid default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  viewed_at timestamptz,
  accepted_at timestamptz,
  declined_at timestamptz
);

create table public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations(id) on delete cascade,
  description text not null check (char_length(trim(description)) between 1 and 500),
  quantity numeric(10,2) not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  line_total numeric(12,2) generated always as (round(quantity * unit_price, 2)) stored,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quotation_status_history (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations(id) on delete cascade,
  previous_status text,
  new_status text not null check (new_status in ('DRAFT','SENT','VIEWED','ACCEPTED','DECLINED','EXPIRED','CANCELLED')),
  changed_by uuid references public.profiles(id),
  change_source text not null check (change_source in ('ADMIN','CUSTOMER','SYSTEM')),
  created_at timestamptz not null default now()
);

create table public.enquiry_notes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  author_id uuid default auth.uid() references public.profiles(id),
  note text not null check (char_length(trim(note)) between 1 and 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index quotations_status_created_idx on public.quotations(status, created_at desc);
create index quotation_items_quote_order_idx on public.quotation_items(quotation_id, sort_order);
create index quotation_history_quote_idx on public.quotation_status_history(quotation_id, created_at);
create index enquiry_notes_enquiry_idx on public.enquiry_notes(enquiry_id, created_at desc);

create trigger quotations_updated_at before update on public.quotations
for each row execute function private.touch_updated_at();
create trigger quotation_items_updated_at before update on public.quotation_items
for each row execute function private.touch_updated_at();
create trigger enquiry_notes_updated_at before update on public.enquiry_notes
for each row execute function private.touch_updated_at();

create function private.assign_quote_number()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.quote_number is null or new.quote_number = '' then
    new.quote_number := 'GHQ-' || extract(year from current_date)::integer::text || '-' ||
      lpad(nextval('public.quotation_number_seq'::regclass)::text, 6, '0');
  end if;
  return new;
end;
$$;
create trigger quotation_number before insert on public.quotations
for each row execute function private.assign_quote_number();

create function private.calculate_quote_totals()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.status <> 'DRAFT' and
     (new.discount_amount is distinct from old.discount_amount or
      new.tax_amount is distinct from old.tax_amount or
      new.customer_note is distinct from old.customer_note or
      new.terms is distinct from old.terms or
      new.valid_until is distinct from old.valid_until) then
    raise exception 'Only draft quotations may be edited';
  end if;
  if tg_op = 'INSERT' then
    new.subtotal := 0;
  else
    select coalesce(sum(line_total), 0) into new.subtotal
      from public.quotation_items where quotation_id = new.id;
  end if;
  new.total := new.subtotal - new.discount_amount + new.tax_amount;
  if new.total < 0 then raise exception 'Discount exceeds subtotal plus tax'; end if;
  return new;
end;
$$;
create trigger quotation_totals before insert or update on public.quotations
for each row execute function private.calculate_quote_totals();

create function private.ensure_quote_item_editable()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  v_id := case when tg_op = 'DELETE' then old.quotation_id else new.quotation_id end;
  if (select status from public.quotations where id = v_id for update) <> 'DRAFT' then
    raise exception 'Only draft quotation items may be edited';
  end if;
  if tg_op = 'UPDATE' and new.quotation_id <> old.quotation_id then
    raise exception 'Quotation items cannot be moved between quotations';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger quotation_item_editable before insert or update or delete on public.quotation_items
for each row execute function private.ensure_quote_item_editable();

create function private.refresh_quote_totals()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.quotations set updated_at = now()
  where id = case when tg_op = 'DELETE' then old.quotation_id else new.quotation_id end;
  return null;
end;
$$;
create trigger quotation_item_totals after insert or update or delete on public.quotation_items
for each row execute function private.refresh_quote_totals();

create function private.record_quote_status()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_source text;
begin
  if tg_op = 'UPDATE' and new.status = old.status then return null; end if;
  v_source := nullif(current_setting('app.quote_change_source', true), '');
  if v_source not in ('ADMIN','CUSTOMER','SYSTEM') or v_source is null then v_source := 'ADMIN'; end if;
  insert into public.quotation_status_history
    (quotation_id, previous_status, new_status, changed_by, change_source)
  values (new.id, case when tg_op = 'INSERT' then null else old.status end,
          new.status, auth.uid(), v_source);
  return null;
end;
$$;
create trigger quotation_status_log after insert or update of status on public.quotations
for each row execute function private.record_quote_status();

alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.quotation_status_history enable row level security;
alter table public.enquiry_notes enable row level security;

create policy quotations_admin_select on public.quotations for select to authenticated
using ((select private.is_admin()));
create policy quotations_admin_insert on public.quotations for insert to authenticated
with check ((select private.is_admin()));
create policy quotations_admin_update on public.quotations for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy quotation_items_admin_select on public.quotation_items for select to authenticated
using ((select private.is_admin()));
create policy quotation_items_admin_insert on public.quotation_items for insert to authenticated
with check ((select private.is_admin()));
create policy quotation_items_admin_update on public.quotation_items for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy quotation_items_admin_delete on public.quotation_items for delete to authenticated
using ((select private.is_admin()));
create policy quotation_history_admin_select on public.quotation_status_history for select to authenticated
using ((select private.is_admin()));
create policy enquiry_notes_admin_select on public.enquiry_notes for select to authenticated
using ((select private.is_admin()));
create policy enquiry_notes_admin_insert on public.enquiry_notes for insert to authenticated
with check ((select private.is_admin()));
create policy enquiry_notes_admin_update on public.enquiry_notes for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy enquiry_notes_admin_delete on public.enquiry_notes for delete to authenticated
using ((select private.is_admin()));

revoke all on public.quotations, public.quotation_items,
  public.quotation_status_history, public.enquiry_notes from anon, authenticated;
grant select, insert, update on public.quotations to authenticated;
grant select, insert, update, delete on public.quotation_items to authenticated;
grant select on public.quotation_status_history to authenticated;
grant select, insert, update, delete on public.enquiry_notes to authenticated;

-- Admin transitions run atomically with the linked enquiry status.
create function public.send_quotation(p_id uuid)
returns public.quotations language plpgsql security definer set search_path = '' as $$
declare q public.quotations;
begin
  if not private.is_admin() then raise exception 'Administrator access required'; end if;
  select * into q from public.quotations where id = p_id for update;
  if not found then raise exception 'Quotation not found'; end if;
  if q.status in ('SENT','VIEWED') then return q; end if;
  if q.status <> 'DRAFT' then raise exception 'This quotation cannot be sent'; end if;
  if q.valid_until is not null and q.valid_until < current_date then
    raise exception 'Quotation expiry date is in the past';
  end if;
  if not exists (select 1 from public.quotation_items where quotation_id = p_id) then
    raise exception 'Add at least one quotation item';
  end if;
  perform set_config('app.quote_change_source', 'ADMIN', true);
  update public.quotations set status = 'SENT',
    public_token = coalesce(public_token, encode(gen_random_bytes(32), 'hex')),
    sent_at = coalesce(sent_at, now()) where id = p_id returning * into q;
  update public.enquiries set status = 'QUOTED' where id = q.enquiry_id;
  return q;
end;
$$;

create function public.cancel_quotation(p_id uuid)
returns public.quotations language plpgsql security definer set search_path = '' as $$
declare q public.quotations;
begin
  if not private.is_admin() then raise exception 'Administrator access required'; end if;
  select * into q from public.quotations where id = p_id for update;
  if not found then raise exception 'Quotation not found'; end if;
  if q.status = 'CANCELLED' then return q; end if;
  perform set_config('app.quote_change_source', 'ADMIN', true);
  update public.quotations set status = 'CANCELLED' where id = p_id returning * into q;
  if q.status = 'CANCELLED' and (select status from public.enquiries where id = q.enquiry_id) in ('QUOTED','CONFIRMED') then
    update public.enquiries set status = 'CANCELLED' where id = q.enquiry_id;
  end if;
  return q;
end;
$$;

-- These two wrappers are called only by server-side Edge Functions with a
-- privileged key. They never return internal notes or the public token.
create function public.get_public_quotation(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare q public.quotations; e public.enquiries; v_items jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('error','invalid'); end if;
  select * into q from public.quotations where public_token = p_token for update;
  if not found then return jsonb_build_object('error','invalid'); end if;
  if q.valid_until < current_date and q.status in ('SENT','VIEWED') then
    perform set_config('app.quote_change_source', 'SYSTEM', true);
    update public.quotations set status = 'EXPIRED' where id = q.id returning * into q;
  elsif q.status = 'SENT' then
    perform set_config('app.quote_change_source', 'CUSTOMER', true);
    update public.quotations set status = 'VIEWED', viewed_at = coalesce(viewed_at, now())
      where id = q.id returning * into q;
  end if;
  select * into e from public.enquiries where id = q.enquiry_id;
  select coalesce(jsonb_agg(jsonb_build_object(
    'description', description, 'quantity', quantity, 'unit_price', unit_price,
    'line_total', line_total) order by sort_order, created_at), '[]'::jsonb)
    into v_items from public.quotation_items where quotation_id = q.id;
  return jsonb_build_object(
    'quote_number', q.quote_number, 'status', q.status, 'currency', q.currency,
    'subtotal', q.subtotal, 'discount_amount', q.discount_amount,
    'tax_amount', q.tax_amount, 'total', q.total,
    'customer_note', q.customer_note, 'terms', q.terms,
    'valid_until', q.valid_until, 'created_at', q.created_at,
    'customer_name', e.customer_name, 'event_type', coalesce(e.custom_event_type, e.event_type),
    'event_date', e.event_date, 'event_time', e.event_time, 'location', e.location,
    'items', v_items);
end;
$$;

create function public.respond_public_quotation(p_token text, p_action text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare q public.quotations;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_action not in ('ACCEPT','DECLINE') then
    return jsonb_build_object('error','invalid');
  end if;
  select * into q from public.quotations where public_token = p_token for update;
  if not found then return jsonb_build_object('error','invalid'); end if;
  if q.valid_until < current_date and q.status in ('SENT','VIEWED') then
    perform set_config('app.quote_change_source', 'SYSTEM', true);
    update public.quotations set status = 'EXPIRED' where id = q.id;
    return jsonb_build_object('error','expired');
  end if;
  if q.status = 'ACCEPTED' and p_action = 'ACCEPT' then return jsonb_build_object('status','ACCEPTED'); end if;
  if q.status = 'DECLINED' and p_action = 'DECLINE' then return jsonb_build_object('status','DECLINED'); end if;
  if q.status in ('EXPIRED','CANCELLED') then return jsonb_build_object('error',lower(q.status)); end if;
  if q.status not in ('SENT','VIEWED') then return jsonb_build_object('error','unavailable'); end if;
  if p_action = 'ACCEPT' then
    perform set_config('app.quote_change_source', 'CUSTOMER', true);
    update public.quotations set status = 'ACCEPTED', accepted_at = coalesce(accepted_at, now())
      where id = q.id;
    update public.enquiries set status = 'CONFIRMED' where id = q.enquiry_id;
    return jsonb_build_object('status','ACCEPTED');
  else
    perform set_config('app.quote_change_source', 'CUSTOMER', true);
    update public.quotations set status = 'DECLINED', declined_at = coalesce(declined_at, now())
      where id = q.id;
    return jsonb_build_object('status','DECLINED');
  end if;
end;
$$;

revoke all on function public.send_quotation(uuid), public.cancel_quotation(uuid),
  public.get_public_quotation(text), public.respond_public_quotation(text,text)
  from public, anon, authenticated;
grant execute on function public.send_quotation(uuid), public.cancel_quotation(uuid) to authenticated;
grant execute on function public.get_public_quotation(text),
  public.respond_public_quotation(text,text) to service_role;
