import { createClient } from 'npm:@supabase/supabase-js@2.117.1';
import { createSendUpdateHandler } from './handler.ts';
import type { NotificationDetails } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const apiKey = Deno.env.get('RESEND_API_KEY');
const from = Deno.env.get('CUSTOMER_UPDATE_EMAIL_FROM');

// Instantiated only for a request; missing environment yields a safe response.
function service() {
  if (!url || !serviceKey) throw new Error('Unavailable');
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

Deno.serve(createSendUpdateHandler({
  siteUrl: Deno.env.get('PUBLIC_SITE_URL'),
  configured: Boolean(apiKey && from && url && serviceKey),
  async authorize(jwt) {
    const supabase = service();
    const { data, error } = await supabase.auth.getUser(jwt);
    if (error || !data.user) return false;
    const { data: profile, error: roleError } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    if (roleError) throw new Error('Unavailable');
    return profile?.role === 'admin';
  },
  async load(id): Promise<NotificationDetails | null> {
    const supabase = service();
    const { data: update, error } = await supabase.from('customer_updates')
      .select('enquiry_id,message,visible_to_customer').eq('id', id).maybeSingle();
    if (error) throw new Error('Unavailable');
    if (!update) return null;
    const { data: enquiry, error: enquiryError } = await supabase.from('enquiries')
      .select('email,customer_name,event_type,custom_event_type,reference,tracking_token').eq('id', update.enquiry_id).maybeSingle();
    if (enquiryError) throw new Error('Unavailable');
    if (!enquiry) return null;
    return {
      customerName: enquiry.customer_name, email: enquiry.email,
      message: update.message, visible: update.visible_to_customer,
      reference: enquiry.reference, trackingToken: enquiry.tracking_token,
      eventType: enquiry.event_type === 'Other' ? enquiry.custom_event_type : enquiry.event_type,
    };
  },
  async claim(id) {
    const supabase = service();
    const { error } = await supabase.from('customer_update_deliveries').insert({ update_id: id });
    if (!error) return 'CLAIMED';
    if (error.code !== '23505') throw new Error('Unavailable');
    const { data: previous, error: readError } = await supabase.from('customer_update_deliveries').select('status').eq('update_id', id).single();
    if (readError) throw new Error('Unavailable');
    if (previous.status === 'ACCEPTED') return 'ACCEPTED';
    // Ambiguous/PENDING attempts require operator review, never an automatic retry.
    return 'BUSY';
  },
  async send(id, details, trackingUrl) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `customer-update/${id}` },
      body: JSON.stringify({
        from, to: [details.email], subject: `GiftHeaven update · ${details.reference}`,
        text: `Hi ${details.customerName},\n\nGiftHeaven has an update regarding your ${details.eventType}:\n\n${details.message}\n\nTrack your request:\n${trackingUrl}\n\nKeep this private link safe. Anyone with it can view your event request updates.`,
      }),
    });
    if (!response.ok) return { status: response.status >= 500 ? 'UNKNOWN' : 'FAILED' };
    const result: unknown = await response.json();
    if (!result || typeof result !== 'object' || !('id' in result) || typeof result.id !== 'string') return { status: 'UNKNOWN' };
    return { status: 'ACCEPTED', providerId: result.id };
  },
  async record(id, status, providerId) {
    const { error } = await service().from('customer_update_deliveries')
      .update({ status, provider_id: providerId ?? null }).eq('update_id', id);
    if (error) throw new Error('Unavailable');
  },
}));
