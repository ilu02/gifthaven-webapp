import { BUDGETS, EVENT_STYLES, EVENT_TYPES, VENUE_TYPES } from '../config/eventOptions';

export type EventType = typeof EVENT_TYPES[number];
export type VenueType = typeof VENUE_TYPES[number];
export type EventStyle = typeof EVENT_STYLES[number];
export type Budget = typeof BUDGETS[number];

export interface EnquiryFormData {
  eventType: EventType | '';
  customEventType: string;
  eventDate: string;
  eventTime: string;
  location: string;
  venueName: string;
  venueType: VenueType | '';
  guestCount: string;
  serviceIds: string[];
  style: EventStyle | '';
  customStyle: string;
  colours: string;
  budget: Budget | '';
  customerName: string;
  phone: string;
  whatsapp: string;
  sameWhatsAppAsPhone: boolean;
  email: string;
  notes: string;
}

export const emptyEnquiryFormData: EnquiryFormData = {
  eventType: '', customEventType: '', eventDate: '', eventTime: '',
  location: '', venueName: '', venueType: '', guestCount: '',
  serviceIds: [], style: '', customStyle: '', colours: '', budget: '',
  customerName: '', phone: '', whatsapp: '', sameWhatsAppAsPhone: false,
  email: '', notes: '',
};

export interface SubmittedEnquiry {
  enquiryId: string;
  uploadToken: string;
  reference: string | null;
  trackingToken: string | null;
}
