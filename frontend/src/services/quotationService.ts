import { getSupabase } from '../lib/supabase';
import { site } from '../data/site';
import { resolvePublicSiteOrigin } from '../utils/publicSiteOrigin';
import { daysUntil } from '../utils/format';
import type { Enquiry } from '../types/database';
import type { AdminQuotationDetail, DraftQuotationInput, PublicQuotation, Quotation, QuotationItem, QuotationStatusHistory, UpcomingEvent } from '../types/quotation';

const quoteFields = 'id,enquiry_id,quote_number,status,currency,subtotal,discount_amount,tax_amount,total,customer_note,terms,valid_until,public_token,created_by,created_at,updated_at,sent_at,viewed_at,accepted_at,declined_at';
const itemFields = 'id,quotation_id,description,quantity,unit_price,line_total,sort_order,created_at,updated_at';
const enquiryFields = 'id,customer_id,operational_status,completed_at,customer_name,email,phone,whatsapp,event_type,custom_event_type,event_date,event_time,event_end_time,location,venue_name,venue_type,guest_count,budget,style,custom_style,colours,notes,status,created_at,updated_at';
function client() { const supabase = getSupabase(); if (!supabase) throw new Error('Quotation service is unavailable.'); return supabase; }

export async function getQuotationByEnquiry(enquiryId: string): Promise<Quotation | null> {
  const { data, error } = await client().from('quotations').select(quoteFields).eq('enquiry_id', enquiryId).maybeSingle();
  if (error) throw new Error('Quotation could not be loaded.');
  return data as Quotation | null;
}
export async function createQuotation(enquiryId: string): Promise<Quotation> {
  const { data, error } = await client().from('quotations').insert({ enquiry_id: enquiryId }).select(quoteFields).single();
  if (error || !data) {
    if (error?.code === '23505') { const existing = await getQuotationByEnquiry(enquiryId); if (existing) return existing; }
    throw new Error('Unable to create quotation.');
  }
  return data as Quotation;
}
export async function getQuotationById(id: string): Promise<AdminQuotationDetail> {
  const supabase = client();
  const { data, error } = await supabase.from('quotations').select(quoteFields).eq('id', id).maybeSingle();
  if (error || !data) throw new Error('Quotation could not be loaded.');
  const quotation = data as Quotation;
  const [enquiryResult, itemsResult, historyResult] = await Promise.all([
    supabase.from('enquiries').select(enquiryFields).eq('id', quotation.enquiry_id).single(),
    supabase.from('quotation_items').select(itemFields).eq('quotation_id', id).order('sort_order').order('created_at'),
    supabase.from('quotation_status_history').select('id,quotation_id,previous_status,new_status,changed_by,change_source,created_at').eq('quotation_id', id).order('created_at'),
  ]);
  if (enquiryResult.error || itemsResult.error || historyResult.error || !enquiryResult.data) throw new Error('Quotation details could not be loaded.');
  return { quotation, enquiry: enquiryResult.data as Enquiry, items: (itemsResult.data ?? []) as QuotationItem[], history: (historyResult.data ?? []) as QuotationStatusHistory[] };
}
export async function saveQuotationDraft(id: string, input: DraftQuotationInput): Promise<Quotation> {
  if (input.items.length > 50 || input.items.some(item => !item.description.trim() || item.quantity <= 0 || item.unit_price < 0)) throw new Error('Check the quotation items before saving.');
  if (input.discount_amount < 0 || input.tax_amount < 0) throw new Error('Discount and tax must not be negative.');
  const { data, error } = await client().rpc('save_quotation_draft', { p_id: id, p_payload: input });
  if (error || !data) throw new Error('Unable to save quotation. Check the amounts and try again.');
  return data as Quotation;
}
export async function sendQuotation(id: string): Promise<Quotation> {
  const { data, error } = await client().rpc('send_quotation', { p_id: id });
  if (error || !data) throw new Error('Unable to send quotation. Add an item and check the expiry date.');
  return data as Quotation;
}
export async function cancelQuotation(id: string): Promise<Quotation> {
  const { data, error } = await client().rpc('cancel_quotation', { p_id: id });
  if (error || !data) throw new Error('Unable to cancel quotation.');
  return data as Quotation;
}
export async function getQuotationHistory(id: string): Promise<QuotationStatusHistory[]> {
  const { data, error } = await client().from('quotation_status_history').select('id,quotation_id,previous_status,new_status,changed_by,change_source,created_at').eq('quotation_id', id).order('created_at');
  if (error) throw new Error('Quotation history could not be loaded.');
  return (data ?? []) as QuotationStatusHistory[];
}
export interface QuotationSummary { quotation: Quotation; customerName: string; eventType: string; }
export async function getQuotations(): Promise<QuotationSummary[]> {
  const supabase = client();
  const { data, error } = await supabase.from('quotations').select(quoteFields).order('created_at', { ascending: false }).limit(1000);
  if (error) throw new Error('Quotations could not be loaded.');
  const quotations = (data ?? []) as Quotation[];
  if (!quotations.length) return [];
  const { data: enquiries, error: enquiryError } = await supabase.from('enquiries').select('id,customer_name,event_type,custom_event_type').in('id', quotations.map(quote => quote.enquiry_id));
  if (enquiryError) throw new Error('Quotation customers could not be loaded.');
  const byId = new Map((enquiries ?? []).map(row => [row.id, row]));
  return quotations.map(quotation => ({ quotation, customerName: byId.get(quotation.enquiry_id)?.customer_name ?? 'Customer', eventType: byId.get(quotation.enquiry_id)?.custom_event_type || byId.get(quotation.enquiry_id)?.event_type || 'Event' }));
}
export async function getEvents(): Promise<UpcomingEvent[]> {
  const supabase = client();
  const { data, error } = await supabase.from('enquiries').select(enquiryFields).in('status', ['CONFIRMED','COMPLETED','CANCELLED']).order('event_date');
  if (error) throw new Error('Events could not be loaded.');
  const enquiries = (data ?? []) as Enquiry[];
  if (!enquiries.length) return [];
  const { data: quotations, error: quoteError } = await supabase.from('quotations').select(quoteFields).in('enquiry_id', enquiries.map(item => item.id));
  if (quoteError) throw new Error('Event quotations could not be loaded.');
  const byEnquiry = new Map(((quotations ?? []) as Quotation[]).map(quote => [quote.enquiry_id, quote]));
  return enquiries.filter(enquiry => enquiry.status !== 'CANCELLED' || byEnquiry.get(enquiry.id)?.accepted_at)
    .map(enquiry => ({ enquiry, quotation: byEnquiry.get(enquiry.id) ?? null, daysUntil: daysUntil(enquiry.event_date) }));
}
export function customerQuotationUrl(token: string): string { return `${resolvePublicSiteOrigin(site.publicSiteUrl, window.location.origin)}/quote/${encodeURIComponent(token)}`; }

async function publicRequest<T>(functionName: string, body: Record<string, string>): Promise<T> {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) throw new Error('Quotation links are unavailable.');
  let response: Response;
  try { response = await fetch(`${url}/functions/v1/${functionName}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); }
  catch { throw new Error('Unable to connect. Please try again.'); }
  let result: unknown;
  try { result = await response.json(); } catch { throw new Error('Quotation service is unavailable.'); }
  if (!response.ok) {
    const message = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string' ? result.error : 'Quotation request could not be completed.';
    throw new Error(message);
  }
  return result as T;
}
export function getPublicQuotation(token: string): Promise<PublicQuotation> { return publicRequest('get-public-quotation', { token }); }
export function respondToQuotation(token: string, action: 'ACCEPT' | 'DECLINE'): Promise<{ status: 'ACCEPTED' | 'DECLINED' }> { return publicRequest('respond-to-quotation', { token, action }); }
