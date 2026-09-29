import { getSupabase } from '../lib/supabase';
import type { CustomerUpdate } from '../types/customerTracking';
const fields = 'id,enquiry_id,message,update_type,created_by,created_at,visible_to_customer';
function client() { const value = getSupabase(); if (!value) throw new Error('Customer updates are unavailable.'); return value; }
export async function getCustomerUpdates(enquiryId: string): Promise<CustomerUpdate[]> {
  const { data, error } = await client().from('customer_updates').select(fields).eq('enquiry_id', enquiryId).order('created_at', { ascending: false });
  if (error) throw new Error('Unable to load customer updates.');
  return (data ?? []) as CustomerUpdate[];
}
export async function createCustomerUpdate(enquiryId: string, message: string, updateType: string): Promise<CustomerUpdate> {
  const { data, error } = await client().from('customer_updates').insert({ enquiry_id: enquiryId, message: message.trim(), update_type: updateType, visible_to_customer: true }).select(fields).single();
  if (error || !data) throw new Error('Unable to save customer update. Please try again.');
  return data as CustomerUpdate;
}
export async function updateCustomerUpdate(id: string, input: Pick<CustomerUpdate, 'message' | 'update_type' | 'visible_to_customer'>): Promise<CustomerUpdate> {
  const { data, error } = await client().from('customer_updates').update({ ...input, message: input.message.trim() }).eq('id', id).select(fields).single();
  if (error || !data) throw new Error('Unable to update customer message.');
  return data as CustomerUpdate;
}
export async function deleteCustomerUpdate(id: string): Promise<void> {
  const { error } = await client().from('customer_updates').delete().eq('id', id);
  if (error) throw new Error('Unable to delete customer update.');
}
export async function sendCustomerUpdateEmail(updateId: string): Promise<string> {
  const { data, error } = await client().functions.invoke('send-customer-update', { body: { updateId } });
  if (error) {
    const response = error.context instanceof Response ? error.context : null;
    if (response?.status === 409) throw new Error('This email is pending or needs review. Check the delivery log before trying again. The update is saved.');
    if (response?.status === 422) throw new Error('The customer’s email address is missing or invalid. Check their contact details before sending. The update is saved.');
    if (response?.status === 502) throw new Error('The email provider’s response could not be confirmed. Check the delivery log before trying again to avoid sending a duplicate. The update is saved.');
    if (response?.status === 503) {
      let status: unknown;
      try {
        const payload: unknown = await response.clone().json();
        if (payload !== null && typeof payload === 'object' && 'status' in payload) status = payload.status;
      } catch { /* Only recognised statuses affect the safe message below. */ }
      if (status === 'NOT_CONFIGURED') throw new Error('Email is not configured. The update is saved and can be shared on WhatsApp.');
      throw new Error('Email is temporarily unavailable. The update is saved. Check the delivery log before trying again.');
    }
    throw new Error('Unable to send the email. The update is saved. Check the delivery log before trying again.');
  }
  if (data?.status === 'ACCEPTED') return 'The email provider accepted this notification. Delivery to the customer is not yet confirmed.';
  if (data?.status === 'ALREADY_ACCEPTED') return 'The email provider has already accepted this notification. No duplicate was sent.';
  throw new Error('Email delivery could not be confirmed. The update is saved.');
}
