import { site } from '../data/site';
import type { Enquiry } from '../types/database';
import { resolvePublicSiteOrigin } from './publicSiteOrigin';

export function trackingUrl(token: string): string {
  return `${resolvePublicSiteOrigin(site.publicSiteUrl, window.location.origin)}/track/${encodeURIComponent(token)}`;
}

export function whatsappUrl(number: string, message: string): string | null {
  let digits = number.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) digits = `260${digits.slice(1)}`;
  if (!/^[1-9]\d{8,14}$/.test(digits)) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function updateTypeLabel(value: string): string {
  return value.toLowerCase().split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

export function customerUpdateShare(enquiry: Enquiry, message: string, token: string): string | null {
  if (!enquiry.whatsapp) return null;
  return whatsappUrl(enquiry.whatsapp, `Hi ${enquiry.customer_name},\n\nGiftHeaven has an update regarding your ${enquiry.custom_event_type || enquiry.event_type}:\n\n${message}\n\nTrack your request here:\n${trackingUrl(token)}`);
}
