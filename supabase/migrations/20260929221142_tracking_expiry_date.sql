-- valid_until is a date and remains valid through that day, matching quotation RPCs.
-- Customer-safe quotation projection, scoped by the matching enquiry token.
-- Drafts stay hidden; no additional client table privileges are granted.
create or replace function public.customer_tracking_snapshot(p_token text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'reference', e.reference,
    'eventType', case when e.event_type = 'Other' then e.custom_event_type else e.event_type end,
    'eventDate', e.event_date, 'eventTime', e.event_time,
    'location', e.location, 'guestCount', e.guest_count,
    'status', e.status,
    'quotation', (
      select jsonb_build_object(
        'number', q.quote_number,
        'status', case when q.status in ('SENT','VIEWED') and q.valid_until < current_date then 'EXPIRED' else q.status end,
        'path', '/quote/' || q.public_token
      ) from public.quotations q where q.enquiry_id = e.id
        and q.status <> 'DRAFT' and q.public_token ~ '^[0-9a-f]{64}$'
    ),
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

grant select on public.quotations to service_role;
