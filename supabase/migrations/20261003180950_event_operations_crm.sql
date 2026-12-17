-- Internal CRM and event operations. Customer-facing projections remain unchanged.
create function private.crm_phone(value text) returns text language sql immutable set search_path = '' as $$
  select case when digits ~ '^0[1-9][0-9]{8}$' then '260' || substr(digits,2)
    when digits ~ '^[1-9][0-9]{8,14}$' then digits else null end
  from (select regexp_replace(coalesce(value,''), '[^0-9]', '', 'g') digits) p;
$$;
revoke all on function private.crm_phone(text) from public;
grant execute on function private.crm_phone(text) to authenticated;

create table public.customers (
 id uuid primary key default gen_random_uuid(), full_name text not null check(length(full_name) between 2 and 120),
 email text check(length(email)<=254), phone text check(length(phone)<=32), whatsapp text check(length(whatsapp)<=32),
 match_email text generated always as (nullif(lower(trim(email)),'')) stored,
 match_phone text generated always as (private.crm_phone(phone)) stored,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index customers_email_idx on public.customers(match_email);
create index customers_phone_idx on public.customers(match_phone);
alter table public.enquiries add column customer_id uuid references public.customers(id) on delete restrict,
 add column operational_status text not null default 'NOT_STARTED' check(operational_status in ('NOT_STARTED','PLANNING','IN_PROGRESS','READY','COMPLETED')),
 add column completed_at timestamptz;
create index enquiries_customer_idx on public.enquiries(customer_id);

-- Serialized matching avoids duplicate records on concurrent submissions. Ambiguous
-- or conflicting contact matches deliberately produce separate customers.
create function private.link_crm_customer() returns trigger language plpgsql security definer set search_path = '' as $$
declare matches uuid[]; email_key text := nullif(lower(trim(new.email)),''); phone_key text := private.crm_phone(new.phone);
begin
 perform pg_advisory_xact_lock(706203);
 select array_agg(c.id) into matches from public.customers c
 where ((email_key is not null and c.match_email=email_key) or (phone_key is not null and c.match_phone=phone_key));
 if cardinality(matches)=1 and exists(select 1 from public.customers c where c.id=matches[1]
  and (email_key is null or c.match_email is null or c.match_email=email_key)
  and (phone_key is null or c.match_phone is null or c.match_phone=phone_key)) then new.customer_id := matches[1];
 else
  insert into public.customers(full_name,email,phone,whatsapp,created_at,updated_at)
  values(new.customer_name,new.email,new.phone,new.whatsapp,new.created_at,new.updated_at) returning id into new.customer_id;
 end if;
 return new;
end $$;
revoke all on function private.link_crm_customer() from public, anon, authenticated;
create trigger enquiries_crm_customer before insert on public.enquiries for each row execute function private.link_crm_customer();
-- Backfill in stable order, retaining every original enquiry field and timestamp.
-- Supabase applies this migration transactionally; failure restores the trigger.
alter table public.enquiries disable trigger enquiries_updated_at;
do $$ declare e record; ids uuid[]; ek text; pk text; cid uuid;
begin
 for e in select * from public.enquiries order by created_at,id loop
  ek := nullif(lower(trim(e.email)),''); pk := private.crm_phone(e.phone);
  select array_agg(c.id) into ids from public.customers c
   where ((ek is not null and c.match_email=ek) or (pk is not null and c.match_phone=pk));
  if cardinality(ids)=1 and exists(select 1 from public.customers c where c.id=ids[1]
   and (ek is null or c.match_email is null or c.match_email=ek)
   and (pk is null or c.match_phone is null or c.match_phone=pk)) then cid:=ids[1]; else
   insert into public.customers(full_name,email,phone,whatsapp,created_at,updated_at)
    values(e.customer_name,e.email,e.phone,e.whatsapp,e.created_at,e.updated_at) returning id into cid;
  end if;
  update public.enquiries set customer_id=cid, operational_status=case when status='COMPLETED' then 'COMPLETED' else 'NOT_STARTED' end where id=e.id;
 end loop;
end $$;

alter table public.enquiries enable trigger enquiries_updated_at;

create table public.customer_notes (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers(id) on delete cascade,
 author_id uuid references public.profiles(id) on delete set null, note text not null check(length(trim(note)) between 1 and 4000),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.checklist_templates (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 120),
 titles text[] not null check(cardinality(titles) between 1 and 50),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.event_tasks (
 id uuid primary key default gen_random_uuid(), enquiry_id uuid not null references public.enquiries(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 180), description text check(length(description)<=4000),
 status text not null default 'TODO' check(status in ('TODO','IN_PROGRESS','BLOCKED','DONE')),
 priority text not null default 'NORMAL' check(priority in ('LOW','NORMAL','HIGH','URGENT')),
 assigned_to uuid references public.profiles(id) on delete set null, due_date date, sort_order integer not null default 0,
 completed_at timestamptz, created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index event_tasks_enquiry_idx on public.event_tasks(enquiry_id);
create index event_tasks_due_idx on public.event_tasks(due_date) where status<>'DONE';
create index event_tasks_assigned_idx on public.event_tasks(assigned_to);
create table public.suppliers (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 180),
 contact_person text check(length(contact_person)<=180), phone text check(length(phone)<=32), email text check(length(email)<=254),
 category text check(length(category)<=80), notes text check(length(notes)<=4000), active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.event_suppliers (
 id uuid primary key default gen_random_uuid(), enquiry_id uuid not null references public.enquiries(id) on delete cascade,
 supplier_id uuid not null references public.suppliers(id) on delete restrict,
 purpose text not null check(length(trim(purpose)) between 1 and 180),
 quoted_cost numeric(12,2) check(quoted_cost>=0), actual_cost numeric(12,2) check(actual_cost>=0),
 status text not null default 'PLANNED' check(status in ('PLANNED','CONTACTED','CONFIRMED','COMPLETED','CANCELLED')),
 notes text check(length(notes)<=4000), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.event_requirements (
 id uuid primary key default gen_random_uuid(), enquiry_id uuid not null references public.enquiries(id) on delete cascade,
 category text not null check(length(trim(category)) between 1 and 80), description text not null check(length(trim(description)) between 1 and 500),
 quantity numeric(12,2) not null default 1 check(quantity>0),
 status text not null default 'NEEDED' check(status in ('NEEDED','ORDERED','AVAILABLE','READY','USED')),
 notes text check(length(notes)<=4000), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index customer_notes_customer_idx on public.customer_notes(customer_id);
create index event_suppliers_enquiry_idx on public.event_suppliers(enquiry_id);
create index event_suppliers_supplier_idx on public.event_suppliers(supplier_id);
create index event_requirements_enquiry_idx on public.event_requirements(enquiry_id);

create function private.operations_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='customer_notes' then
  if tg_op='INSERT' then new.author_id:=auth.uid(); else
   if new.author_id is not null or exists(select 1 from public.profiles where id=old.author_id) then new.author_id:=old.author_id; end if;
   new.created_at:=old.created_at; end if;
 elsif tg_table_name='event_tasks' then
  if tg_op='INSERT' then new.created_by:=auth.uid(); else
   if new.created_by is not null or exists(select 1 from public.profiles where id=old.created_by) then new.created_by:=old.created_by; end if;
   new.created_at:=old.created_at; end if;
  if new.status='DONE' then
   if tg_op='UPDATE' and old.status='DONE' then new.completed_at:=old.completed_at; else new.completed_at:=now(); end if;
  else new.completed_at:=null; end if;
 end if;
 return new;
end $$;
revoke all on function private.operations_stamp() from public;
create trigger customer_notes_author before insert or update on public.customer_notes for each row execute function private.operations_stamp();
create trigger event_tasks_stamp before insert or update on public.event_tasks for each row execute function private.operations_stamp();
create function private.require_operational_event() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.enquiries where id=new.enquiry_id and status in ('CONFIRMED','COMPLETED','CANCELLED')) then
  raise exception 'A confirmed event is required';
 end if;
 return new;
end $$;
revoke all on function private.require_operational_event() from public;
create function private.sync_event_completion() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='COMPLETED' then
  new.operational_status:='COMPLETED';
  if old.status is distinct from 'COMPLETED' then new.completed_at:=now(); else new.completed_at:=old.completed_at; end if;
 elsif old.status='COMPLETED' then new.operational_status:='PLANNING'; new.completed_at:=null;
 elsif new.operational_status='COMPLETED' then raise exception 'Complete the event to finish operations';
 end if;
 return new;
end $$;
revoke all on function private.sync_event_completion() from public;
create trigger enquiries_operations_completion before update on public.enquiries for each row execute function private.sync_event_completion();

do $$ declare tab text; begin
 foreach tab in array array['customers','customer_notes','event_tasks','suppliers','event_suppliers','event_requirements','checklist_templates'] loop
  execute format('alter table public.%I enable row level security',tab);
  execute format('revoke all on public.%I from anon, authenticated',tab);
  execute format('grant select,insert,update,delete on public.%I to authenticated',tab);
  execute format('create policy %I on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))',tab||'_admin_only',tab);
  execute format('create trigger %I before update on public.%I for each row execute function private.touch_updated_at()',tab||'_updated',tab);
 end loop;
 foreach tab in array array['event_tasks','event_suppliers','event_requirements'] loop
  execute format('create trigger %I before insert or update of enquiry_id on public.%I for each row execute function private.require_operational_event()',tab||'_event',tab);
 end loop;
end $$;

-- Invoker views aggregate inside the caller's RLS scope, without per-customer queries.
create view public.customer_summaries with (security_invoker=true) as
 select c.id,c.full_name,c.email,c.phone,c.whatsapp,c.created_at,c.updated_at,
 (select count(*) from public.enquiries e where e.customer_id=c.id) enquiry_count,
 (select count(*) from public.enquiries e where e.customer_id=c.id and e.status in ('CONFIRMED','COMPLETED')) confirmed_events,
 greatest(c.updated_at,
  (select max(e.updated_at) from public.enquiries e where e.customer_id=c.id),
  (select max(q.updated_at) from public.quotations q join public.enquiries e on e.id=q.enquiry_id where e.customer_id=c.id),
  (select max(n.updated_at) from public.customer_notes n where n.customer_id=c.id)) last_activity
 from public.customers c;
create view public.event_task_summaries with (security_invoker=true) as
 select e.id enquiry_id, count(t.id) total, count(t.id) filter(where t.status='DONE') done
 from public.enquiries e left join public.event_tasks t on t.enquiry_id=e.id
 where e.status in ('CONFIRMED','COMPLETED','CANCELLED') group by e.id;
revoke all on public.customer_summaries,public.event_task_summaries from anon,authenticated;
grant select on public.customer_summaries,public.event_task_summaries to authenticated;

create function public.apply_event_checklist(p_enquiry_id uuid,p_template_id uuid) returns integer
language plpgsql security invoker set search_path='' as $$
declare titles text[]; task_title text; added integer:=0;
begin
 if not private.is_admin() then raise exception 'Admin access required'; end if;
 perform 1 from public.enquiries where id=p_enquiry_id and status='CONFIRMED' for update;
 if not found then raise exception 'A confirmed event is required'; end if;
 select t.titles into titles from public.checklist_templates t where t.id=p_template_id;
 if titles is null then raise exception 'Checklist unavailable'; end if;
 foreach task_title in array titles loop
  if length(trim(task_title)) not between 1 and 180 then raise exception 'Invalid task title'; end if;
  -- Reapplying a template never duplicates an unchanged checklist task.
  if not exists(select 1 from public.event_tasks t where t.enquiry_id=p_enquiry_id and lower(trim(t.title))=lower(trim(task_title))) then
   insert into public.event_tasks(enquiry_id,title,sort_order) values(p_enquiry_id,trim(task_title),added);
   added:=added+1;
  end if;
 end loop;
 return added;
end $$;
revoke all on function public.apply_event_checklist(uuid,uuid) from public,anon;
grant execute on function public.apply_event_checklist(uuid,uuid) to authenticated;
