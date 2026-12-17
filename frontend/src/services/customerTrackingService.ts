import { getSupabase } from '../lib/supabase';
import type { CustomerTrackingData, TrackingAccess } from '../types/customerTracking';
import { isTrackingToken } from '../../../supabase/functions/_shared/tracking';

export class TrackingUnavailableError extends Error {
  constructor(public readonly invalid: boolean) {
    super(invalid ? 'This tracking link is invalid or no longer active.' : 'Unable to load your request. Please try again.');
  }
}

export async function getCustomerTracking(token: string): Promise<CustomerTrackingData> {
  if (!isTrackingToken(token)) throw new TrackingUnavailableError(true);
  const client = getSupabase();
  if (!client) throw new TrackingUnavailableError(false);
  const { data, error } = await client.functions.invoke('get-customer-tracking', { body: { token } });
  if (error) {
    const status: unknown = error.context instanceof Response ? error.context.status : undefined;
    throw new TrackingUnavailableError(status === 400 || status === 404);
  }
  if (!data || typeof data.reference !== 'string' || !data.status || !Array.isArray(data.updates) || !Array.isArray(data.timeline)) throw new TrackingUnavailableError(false);
  return data as CustomerTrackingData;
}

export async function getTrackingAccess(enquiryId: string): Promise<TrackingAccess> {
  const client = getSupabase();
  if (!client) throw new Error('Tracking links are unavailable.');
  const { data, error } = await client.from('enquiries').select('reference,tracking_token,tracking_token_created_at').eq('id', enquiryId).single();
  if (error || !data || !isTrackingToken(data.tracking_token)) throw new Error('The tracking link could not be loaded. Please try again later.');
  return data as TrackingAccess;
}

export async function regenerateTrackingToken(enquiryId: string): Promise<Pick<TrackingAccess, 'tracking_token' | 'tracking_token_created_at'>> {
  const client = getSupabase();
  if (!client) throw new Error('Tracking links are unavailable.');
  const { data, error } = await client.rpc('regenerate_tracking_token', { p_enquiry_id: enquiryId });
  if (error || !data || !isTrackingToken(data.tracking_token) || typeof data.tracking_token_created_at !== 'string') throw new Error('Unable to regenerate the tracking link. Please try again.');
  return { tracking_token: data.tracking_token, tracking_token_created_at: data.tracking_token_created_at };
}
