import { getSupabase } from '../lib/supabase';
import type { EnquiryFormData, SubmittedEnquiry } from '../types/enquiry';
import { uploadInspirationImages, validateInspirationFiles } from './storageService';

export class PartialEnquiryError extends Error {
  constructor(public readonly enquiry: SubmittedEnquiry, public readonly failedImages: number) {
    super(`${failedImages} inspiration ${failedImages === 1 ? 'image could' : 'images could'} not be uploaded. Your enquiry details were received.`);
    this.name = 'PartialEnquiryError';
  }
}

export async function createEnquiry(form: EnquiryFormData, files: File[]): Promise<SubmittedEnquiry> {
  const imageError = validateInspirationFiles(files);
  if (imageError) throw new Error(imageError);
  const supabase = getSupabase();
  if (!supabase) throw new Error('Online quotation requests are not available yet. Please contact GiftHeaven on Instagram.');

  const { data, error } = await supabase.rpc('submit_enquiry', {
    p_request: {
      customer_name: form.customerName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      whatsapp: form.sameWhatsAppAsPhone ? form.phone.trim() : form.whatsapp.trim(),
      event_type: form.eventType,
      custom_event_type: form.eventType === 'Other' ? form.customEventType.trim() : null,
      event_date: form.eventDate,
      event_time: form.eventTime || null,
      location: form.location.trim(),
      venue_name: form.venueName.trim(),
      venue_type: form.venueType || null,
      guest_count: form.guestCount ? Number(form.guestCount) : null,
      service_ids: form.serviceIds,
      budget: form.budget || null,
      style: form.style || null,
      custom_style: form.style === 'Other' ? form.customStyle.trim() : null,
      colours: form.colours.trim(),
      notes: form.notes.trim(),
    },
  });

  if (error) throw new Error('Your enquiry could not be submitted. Please try again.');
  const result = data as { enquiry_id?: unknown; upload_token?: unknown; reference?: unknown; tracking_token?: unknown } | null;
  if (typeof result?.enquiry_id !== 'string' || typeof result.upload_token !== 'string') {
    throw new Error('We could not confirm your enquiry. Please contact GiftHeaven before trying again.');
  }

  const enquiry: SubmittedEnquiry = {
    enquiryId: result.enquiry_id, uploadToken: result.upload_token,
    reference: typeof result.reference === 'string' ? result.reference : null,
    trackingToken: typeof result.tracking_token === 'string' && /^[0-9a-f]{64}$/.test(result.tracking_token) ? result.tracking_token : null,
  };
  if (files.length > 0) {
    const failedImages = await uploadInspirationImages(files, enquiry);
    if (failedImages > 0) throw new PartialEnquiryError(enquiry, failedImages);
  }
  return enquiry;
}
