-- GiftHeaven quotation enquiries and portfolio data.
-- Apply this migration to a Supabase project before enabling the frontend form.

create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (full_name is null or char_length(full_name) <= 120),
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  email text check (email is null or char_length(email) between 3 and 254),
  phone text not null check (char_length(phone) between 7 and 32),
  whatsapp text check (whatsapp is null or char_length(whatsapp) between 7 and 32),
  event_type text not null check (event_type in ('Birthday', 'Dinner', 'Baby Shower', 'Picnic', 'Engagement', 'Surprise', 'Other')),
  custom_event_type text check (custom_event_type is null or char_length(custom_event_type) <= 120),
  event_date date not null,
  event_time time,
  location text not null check (char_length(location) between 2 and 180),
  venue_name text check (venue_name is null or char_length(venue_name) <= 180),
  venue_type text check (venue_type is null or venue_type in ('Indoor', 'Outdoor', 'Not sure yet')),
  guest_count integer check (guest_count is null or guest_count between 1 and 10000),
  budget text check (budget is null or budget in ('Under K1,000', 'K1,000 - K2,500', 'K2,500 - K5,000', 'K5,000 - K10,000', 'K10,000+', 'Not sure yet')),
  style text check (style is null or style in ('Elegant', 'Romantic', 'Minimal', 'Colourful', 'Luxury', 'Kids', 'Surprise Me', 'Other')),
  custom_style text check (custom_style is null or char_length(custom_style) <= 120),
  colours text check (colours is null or char_length(colours) <= 180),
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'NEW' check (status in ('NEW', 'REVIEWING', 'QUOTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
  -- A random, non-public capability for attaching images to this request.
  upload_token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint custom_event_type_required check (event_type <> 'Other' or nullif(trim(custom_event_type), '') is not null),
  constraint custom_style_required check (style is distinct from 'Other' or nullif(trim(custom_style), '') is not null)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 120),
  slug text not null unique,
  description text,
  image_url text,
  active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.enquiry_services (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  -- The visitor must know this private capability to add a service.
  submission_token uuid not null,
  created_at timestamptz not null default now(),
  unique (enquiry_id, service_id)
);

create table public.inspiration_images (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  submission_token uuid not null,
  storage_path text not null unique,
  original_filename text check (original_filename is null or char_length(original_filename) <= 255),
  created_at timestamptz not null default now()
);

create table public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  title text,
  category text,
  description text,
  storage_path text not null unique,
  featured boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  review text not null,
  rating integer check (rating is null or rating between 1 and 5),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index enquiries_status_created_at_idx on public.enquiries (status, created_at desc);
create index enquiry_services_enquiry_id_idx on public.enquiry_services (enquiry_id);
create index inspiration_images_enquiry_id_idx on public.inspiration_images (enquiry_id);

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
for each row execute function private.touch_updated_at();
create trigger services_updated_at before update on public.services
for each row execute function private.touch_updated_at();
create trigger enquiries_updated_at before update on public.enquiries
for each row execute function private.touch_updated_at();
create trigger gallery_images_updated_at before update on public.gallery_images
for each row execute function private.touch_updated_at();

-- The helper is outside the exposed API schema and can read profiles without
-- a recursive profiles policy. Only the caller's auth.uid() is considered.
create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function private.can_write_enquiry(p_enquiry_id uuid, p_token uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.enquiries e
    where e.id = p_enquiry_id and e.upload_token = p_token
      and e.created_at > now() - interval '24 hours'
      and e.status in ('NEW', 'REVIEWING')
  );
$$;

create function private.can_link_service(p_enquiry_id uuid, p_token uuid, p_service_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_write_enquiry(p_enquiry_id, p_token)
    and exists (select 1 from public.services where id = p_service_id and active);
$$;

create function private.can_record_image(p_enquiry_id uuid, p_token uuid, p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_write_enquiry(p_enquiry_id, p_token)
    and p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$'
    and split_part(p_path, '/', 1) = p_enquiry_id::text
    and split_part(p_path, '/', 2) = p_token::text
    and exists (
      select 1 from storage.objects
      where bucket_id = 'event-inspiration' and name = p_path
    );
$$;

create function private.enforce_inspiration_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.enquiries where id = new.enquiry_id for update;
  if (select count(*) from public.inspiration_images where enquiry_id = new.enquiry_id) >= 5 then
    raise exception 'Maximum of five inspiration images';
  end if;
  return new;
end;
$$;

create trigger inspiration_images_limit before insert on public.inspiration_images
for each row execute function private.enforce_inspiration_limit();

alter table public.profiles enable row level security;
alter table public.enquiries enable row level security;
alter table public.services enable row level security;
alter table public.enquiry_services enable row level security;
alter table public.inspiration_images enable row level security;
alter table public.gallery_images enable row level security;
alter table public.reviews enable row level security;

create policy profiles_admin_read on public.profiles for select to authenticated
using ((select private.is_admin()));

create policy enquiries_public_insert on public.enquiries for insert to anon, authenticated
with check (status = 'NEW');
create policy enquiries_admin_read on public.enquiries for select to authenticated
using ((select private.is_admin()));
create policy enquiries_admin_update on public.enquiries for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

create policy services_public_read on public.services for select to anon, authenticated
using (active or (select private.is_admin()));
create policy services_admin_insert on public.services for insert to authenticated
with check ((select private.is_admin()));
create policy services_admin_update on public.services for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy services_admin_delete on public.services for delete to authenticated
using ((select private.is_admin()));

create policy enquiry_services_admin_read on public.enquiry_services for select to authenticated
using ((select private.is_admin()));
create policy enquiry_services_public_insert on public.enquiry_services for insert to anon, authenticated
with check (private.can_link_service(enquiry_id, submission_token, service_id));
create policy inspiration_images_admin_read on public.inspiration_images for select to authenticated
using ((select private.is_admin()));
create policy inspiration_images_public_insert on public.inspiration_images for insert to anon, authenticated
with check (private.can_record_image(enquiry_id, submission_token, storage_path));

create policy gallery_public_read on public.gallery_images for select to anon, authenticated
using (true);
create policy gallery_admin_insert on public.gallery_images for insert to authenticated
with check ((select private.is_admin()));
create policy gallery_admin_update on public.gallery_images for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy gallery_admin_delete on public.gallery_images for delete to authenticated
using ((select private.is_admin()));

create policy reviews_public_read on public.reviews for select to anon, authenticated
using (approved or (select private.is_admin()));
create policy reviews_admin_insert on public.reviews for insert to authenticated
with check ((select private.is_admin()));
create policy reviews_admin_update on public.reviews for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy reviews_admin_delete on public.reviews for delete to authenticated
using ((select private.is_admin()));

-- Keep table privileges narrow as well as enforcing RLS. Visitors cannot read
-- enquiries, profile roles, or inspiration image paths through the Data API.
revoke all on public.profiles, public.enquiries, public.services,
  public.enquiry_services, public.inspiration_images, public.gallery_images,
  public.reviews from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (customer_name, email, phone, whatsapp, event_type, event_date,
  custom_event_type, event_time, location, venue_name, venue_type, guest_count,
  budget, style, custom_style, colours, notes) on public.enquiries to anon, authenticated;
grant select, update on public.enquiries to authenticated;
grant select on public.services, public.gallery_images, public.reviews to anon, authenticated;
grant insert, update, delete on public.services, public.gallery_images,
  public.reviews to authenticated;
grant select on public.enquiry_services, public.inspiration_images to authenticated;
grant insert (enquiry_id, service_id, submission_token) on public.enquiry_services to anon, authenticated;
grant insert (enquiry_id, submission_token, storage_path, original_filename)
  on public.inspiration_images to anon, authenticated;

-- These are reference choices, not example customer data. They are installed
-- with the migration so remote and local forms have matching service options.
insert into public.services (name, slug, description, display_order) values
  ('Birthday Setup', 'birthday-setup', 'A celebration styled around you.', 10),
  ('Dinner Setup', 'dinner-setup', 'A thoughtful setting for a special meal.', 20),
  ('Baby Shower', 'baby-shower', 'A warm welcome for a little one.', 30),
  ('Picnic Setup', 'picnic-setup', 'A charming outdoor setting.', 40),
  ('Table Setup', 'table-setup', 'Place settings and table styling.', 50),
  ('Backdrop', 'backdrop', 'A focal point for your celebration.', 60),
  ('Balloons', 'balloons', 'Balloon styling for your chosen theme.', 70),
  ('Flowers', 'flowers', 'Floral touches for your event.', 80),
  ('Room Décor', 'room-decor', 'Transform a room for a special occasion.', 90),
  ('Gift Packaging', 'gift-packaging', 'Beautiful presentation for a gift.', 100),
  ('Full Event Setup', 'full-event-setup', 'A complete setup tailored to your event.', 110),
  ('Other', 'other', 'Tell us about another service you need.', 120);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('event-inspiration', 'event-inspiration', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('gallery', 'gallery', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- A browser visitor first submits the enquiry, then may upload for 24 hours
-- under its returned random ID/token prefix. The bucket remains private.
create function private.can_upload_inspiration(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$'
    and exists (
      select 1 from public.enquiries e
      where e.id::text = split_part(p_path, '/', 1)
        and e.upload_token::text = split_part(p_path, '/', 2)
        and e.created_at > now() - interval '24 hours'
        and e.status in ('NEW', 'REVIEWING')
        and (
          select count(*) from storage.objects o
          where o.bucket_id = 'event-inspiration'
            and o.name like e.id::text || '/' || e.upload_token::text || '/%'
        ) < 5
    );
$$;

create policy inspiration_public_upload on storage.objects for insert to anon, authenticated
with check (bucket_id = 'event-inspiration' and private.can_upload_inspiration(name));
create policy inspiration_admin_read on storage.objects for select to authenticated
using (bucket_id = 'event-inspiration' and (select private.is_admin()));
create policy gallery_admin_manage on storage.objects for all to authenticated
using (bucket_id = 'gallery' and (select private.is_admin()))
with check (bucket_id = 'gallery' and (select private.is_admin()));

-- All writes to child tables happen in narrow private functions. The public
-- wrappers below are SECURITY INVOKER, and the definer functions are not in
-- the exposed public API schema.
create function private.create_enquiry(p_request jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_token uuid;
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
  ) returning id, upload_token into v_id, v_token;

  insert into public.enquiry_services (enquiry_id, service_id, submission_token)
  select v_id, unnest(v_service_ids), v_token;

  return jsonb_build_object('enquiry_id', v_id, 'upload_token', v_token);
end;
$$;

create function public.submit_enquiry(p_request jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$ select private.create_enquiry(p_request) $$;

create function private.record_inspiration(p_enquiry_id uuid, p_token uuid, p_path text, p_original_filename text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_record_image(p_enquiry_id, p_token, p_path) then
    raise exception 'Invalid inspiration image';
  end if;
  insert into public.inspiration_images (enquiry_id, submission_token, storage_path, original_filename)
  values (p_enquiry_id, p_token, p_path, left(p_original_filename, 255));
end;
$$;

create function public.attach_inspiration(p_enquiry_id uuid, p_token uuid, p_path text, p_original_filename text)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.record_inspiration(p_enquiry_id, p_token, p_path, p_original_filename) $$;

revoke all on schema private from public;
revoke all on function private.is_admin(), private.can_write_enquiry(uuid, uuid),
  private.can_link_service(uuid, uuid, uuid), private.can_record_image(uuid, uuid, text),
  private.can_upload_inspiration(text), private.create_enquiry(jsonb),
  private.record_inspiration(uuid, uuid, text, text), public.submit_enquiry(jsonb),
  public.attach_inspiration(uuid, uuid, text, text)
  from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin(), private.can_write_enquiry(uuid, uuid),
  private.can_link_service(uuid, uuid, uuid), private.can_record_image(uuid, uuid, text),
  private.can_upload_inspiration(text)
  to anon, authenticated;
grant execute on function private.create_enquiry(jsonb),
  private.record_inspiration(uuid, uuid, text, text) to anon, authenticated;
grant execute on function public.submit_enquiry(jsonb),
  public.attach_inspiration(uuid, uuid, text, text) to anon, authenticated;
