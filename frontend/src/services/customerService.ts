import { operationsClient as client, loadRows } from './operationsClient';
import type { CustomerSummary, CustomerNote } from '../types/operations';
import type { Enquiry } from '../types/database';
import type { Quotation } from '../types/quotation';
export async function getCustomers(search = '', page = 0) {
  let query = client()
    .from('customer_summaries')
    .select('*', { count: 'exact' })
    .order('last_activity', { ascending: false })
    .order('id')
    .range(page * 30, page * 30 + 29);
  // Restrict PostgREST filter syntax while preserving ordinary contact searches.
  const term = search
    .replace(/[,()"%*\\]/g, ' ')
    .trim()
    .slice(0, 120);
  if (term)
    query = query.or(
      `full_name.ilike.%${term}%,phone.ilike.%${term}%,whatsapp.ilike.%${term}%,email.ilike.%${term}%`,
    );
  const { data, error, count } = await query;
  if (error) throw new Error('Unable to load customers.');
  return { items: (data ?? []) as CustomerSummary[], count: count ?? 0 };
}
export type CustomerEnquiry = Pick<
  Enquiry,
  | 'id'
  | 'customer_id'
  | 'customer_name'
  | 'event_type'
  | 'custom_event_type'
  | 'event_date'
  | 'status'
  | 'created_at'
  | 'updated_at'
  | 'completed_at'
>;
export type CustomerQuotation = Pick<
  Quotation,
  | 'id'
  | 'enquiry_id'
  | 'quote_number'
  | 'status'
  | 'created_at'
  | 'sent_at'
  | 'accepted_at'
  | 'declined_at'
  | 'updated_at'
>;
export async function getCustomer(id: string) {
  const [customer, enquiries, notes, quotations] = await Promise.all([
    client().from('customer_summaries').select('*').eq('id', id).single(),
    loadRows<CustomerEnquiry>(
      (from, to) =>
        client()
          .from('enquiries')
          .select(
            'id,customer_id,customer_name,event_type,custom_event_type,event_date,status,created_at,updated_at,completed_at',
            { count: 'exact' },
          )
          .eq('customer_id', id)
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to),
      'Unable to load customer history.',
    ),
    loadRows<CustomerNote>(
      (from, to) =>
        client()
          .from('customer_notes')
          .select('id,customer_id,author_id,note,created_at,updated_at', { count: 'exact' })
          .eq('customer_id', id)
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to),
      'Unable to load customer notes.',
    ),
    loadRows<CustomerQuotation>(
      (from, to) =>
        client()
          .from('quotations')
          .select(
            'id,enquiry_id,quote_number,status,created_at,sent_at,accepted_at,declined_at,updated_at,enquiries!inner(customer_id)',
            { count: 'exact' },
          )
          .eq('enquiries.customer_id', id)
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to),
      'Unable to load quotations.',
    ),
  ]);
  if (customer.error) throw new Error('Unable to load customer.');
  return { customer: customer.data as CustomerSummary, enquiries, notes, quotations };
}
export async function saveCustomerNote(customerId: string, note: string, id?: string) {
  const query = id
    ? client().from('customer_notes').update({ note: note.trim() }).eq('id', id).eq('customer_id', customerId)
    : client().from('customer_notes').insert({ customer_id: customerId, note: note.trim() });
  const { error } = await query.select('id').single();
  if (error) throw new Error('Unable to save customer note.');
}
export async function deleteCustomerNote(id: string) {
  const { error } = await client().from('customer_notes').delete().eq('id', id).select('id').single();
  if (error) throw new Error('Unable to delete customer note.');
}
