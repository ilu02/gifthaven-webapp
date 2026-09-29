-- Save quotation header and line items as one draft transaction.
create function public.save_quotation_draft(p_id uuid, p_payload jsonb)
returns public.quotations language plpgsql security definer set search_path = '' as $$
declare q public.quotations; v_items jsonb;
begin
  if not private.is_admin() then raise exception 'Administrator access required'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text) > 30000 then
    raise exception 'Invalid quotation draft';
  end if;
  v_items := p_payload->'items';
  if jsonb_typeof(v_items) is distinct from 'array' or jsonb_array_length(v_items) > 50 then
    raise exception 'Invalid quotation items';
  end if;
  select * into q from public.quotations where id = p_id for update;
  if not found then raise exception 'Quotation not found'; end if;
  if q.status <> 'DRAFT' then raise exception 'Only draft quotations may be edited'; end if;

  -- A temporary zero discount keeps intermediate item-trigger totals valid.
  update public.quotations set discount_amount = 0, tax_amount = 0 where id = p_id;
  delete from public.quotation_items where quotation_id = p_id;
  insert into public.quotation_items (quotation_id, description, quantity, unit_price, sort_order)
  select p_id, trim(item->>'description'), (item->>'quantity')::numeric,
    (item->>'unit_price')::numeric, ordinal::integer - 1
  from jsonb_array_elements(v_items) with ordinality as rows(item, ordinal);

  update public.quotations set
    discount_amount = coalesce((p_payload->>'discount_amount')::numeric, 0),
    tax_amount = coalesce((p_payload->>'tax_amount')::numeric, 0),
    customer_note = nullif(trim(p_payload->>'customer_note'), ''),
    terms = nullif(trim(p_payload->>'terms'), ''),
    valid_until = nullif(p_payload->>'valid_until', '')::date
  where id = p_id returning * into q;
  return q;
end;
$$;
revoke all on function public.save_quotation_draft(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.save_quotation_draft(uuid,jsonb) to authenticated;
