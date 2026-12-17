import type { EnquiryFormData } from '../../types/enquiry';
import { validateInspirationFiles } from '../../services/storageService';

function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export const minimumEventDate = localToday();

export function validateStep(step: number, form: EnquiryFormData, files: File[]): string | null {
  switch (step) {
    case 0:
      if (!form.eventType) return 'Please select your event type.';
      if (form.eventType === 'Other' && !form.customEventType.trim()) return 'Please tell us about your event.';
      return null;
    case 1:
      if (!form.eventDate) return 'Please choose your event date.';
      if (form.eventDate < localToday()) return 'Please choose a date that is today or later.';
      if (!form.location.trim()) return 'Please enter the event location.';
      if (form.guestCount && (!Number.isInteger(Number(form.guestCount)) || Number(form.guestCount) < 1 || Number(form.guestCount) > 10000)) return 'Please enter a valid number of guests.';
      return null;
    case 2:
      return form.serviceIds.length ? null : 'Please select at least one service.';
    case 3:
      if (form.style === 'Other' && !form.customStyle.trim()) return 'Please describe your preferred style.';
      return null;
    case 4:
      return validateInspirationFiles(files);
    case 6:
      if (form.customerName.trim().length < 2) return 'Please enter your name.';
      if (!/^[+\d][\d\s()-]{6,31}$/.test(form.phone.trim())) return 'Please enter your phone number.';
      if (!form.sameWhatsAppAsPhone && form.whatsapp.trim() && !/^[+\d][\d\s()-]{6,31}$/.test(form.whatsapp.trim())) return 'Please enter a valid WhatsApp number or leave it blank.';
      if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Please enter a valid email address or leave it blank.';
      if (form.notes.length > 2000) return 'Keep your notes under 2,000 characters.';
      return null;
    default:
      return null;
  }
}
