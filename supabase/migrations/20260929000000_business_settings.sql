-- One public, customer-safe settings row. Only verified admins can change it.
create table public.business_settings (
  id uuid primary key default '00000000-0000-4000-8000-000000000001'::uuid
    check (id = '00000000-0000-4000-8000-000000000001'::uuid),
  business_name text not null default 'GiftHeaven' check (char_length(business_name) between 2 and 120),
  tagline text not null default '' check (char_length(tagline) <= 240),
  phone text not null default '' check (char_length(phone) <= 32),
  whatsapp text not null default '' check (char_length(whatsapp) <= 32),
  email text not null default '' check (char_length(email) <= 254),
  address text not null default '' check (char_length(address) <= 240),
  instagram_url text not null default '' check (char_length(instagram_url) <= 500),
  tiktok_url text not null default '' check (char_length(tiktok_url) <= 500),
  facebook_url text not null default '' check (char_length(facebook_url) <= 500),
  default_currency text not null default 'ZMW' check (default_currency ~ '^[A-Z]{3}$'),
  quotation_terms text not null default '' check (char_length(quotation_terms) <= 5000),
  payment_instructions text not null default '' check (char_length(payment_instructions) <= 5000),
  default_deposit_type text not null default 'NONE' check (default_deposit_type in ('NONE', 'PERCENT', 'FIXED')),
  default_deposit_value numeric(12,2) not null default 0 check (default_deposit_value >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null,
  check (default_deposit_type <> 'PERCENT' or default_deposit_value <= 100)
);

insert into public.business_settings (id) values ('00000000-0000-4000-8000-000000000001');
alter table public.business_settings enable row level security;
revoke all on public.business_settings from anon, authenticated;
grant select (id, business_name, tagline, phone, whatsapp, email, address,
  instagram_url, tiktok_url, facebook_url, default_currency, quotation_terms,
  payment_instructions, default_deposit_type, default_deposit_value, updated_at)
  on public.business_settings to anon, authenticated;
grant update on public.business_settings to authenticated;
create policy business_settings_public_read on public.business_settings for select to anon, authenticated using (true);
create policy business_settings_admin_update on public.business_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create function private.stamp_business_settings() returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;
create trigger business_settings_stamp before update on public.business_settings
for each row execute function private.stamp_business_settings();
