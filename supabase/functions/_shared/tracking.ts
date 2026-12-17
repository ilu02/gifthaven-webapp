// Deliberately small public DTO. Never spread an enquiry row into this object.
export type CustomerUpdateType = string;

export interface CustomerVisibleUpdate {
  id: string;
  type: CustomerUpdateType;
  message: string;
  createdAt: string;
}

export interface CustomerTrackingStatus {
  code: 'RECEIVED' | 'REVIEWING' | 'PREPARING_QUOTATION' | 'QUOTATION_READY' | 'QUOTATION_ACCEPTED' | 'QUOTATION_DECLINED' | 'QUOTATION_EXPIRED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  label: string;
  description: string;
}

export interface TrackingTimelineItem {
  key: string;
  label: string;
  state: 'complete' | 'current' | 'upcoming';
}

export interface CustomerTrackingData {
  reference: string;
  eventType: string;
  eventDate: string;
  eventTime: string | null;
  location: string;
  guestCount: number | null;
  status: CustomerTrackingStatus;
  timeline: TrackingTimelineItem[];
  updates: CustomerVisibleUpdate[];
  quotation: { number: string; status: string; label: string; path: string } | null;
  // Payment and receipt modules are not implemented.
  payment: null;
  receipts: never[];
}

export const trackingTokenPattern = /^[0-9a-f]{64}$/;

export function isTrackingToken(value: unknown): value is string {
  return typeof value === 'string' && trackingTokenPattern.test(value);
}

export function customerStatus(status: string): CustomerTrackingStatus {
  switch (status) {
    case 'REVIEWING': return { code: 'REVIEWING', label: 'Under Review', description: 'We are reviewing the details of your event request.' };
    // An internal QUOTED flag is not proof that a customer quotation is published.
    case 'QUOTED': return { code: 'PREPARING_QUOTATION', label: 'Quotation Being Prepared', description: 'Contact GiftHeaven for your quotation. A quotation link is not available here yet.' };
    case 'CONFIRMED': return { code: 'CONFIRMED', label: 'Event Confirmed', description: 'Your event has been confirmed. We look forward to celebrating with you.' };
    case 'COMPLETED': return { code: 'COMPLETED', label: 'Event Completed', description: 'Thank you for choosing GiftHeaven.' };
    case 'CANCELLED': return { code: 'CANCELLED', label: 'Event Cancelled', description: 'Your event request has been cancelled. Please contact us if you need help.' };
    default: return { code: 'RECEIVED', label: 'Request Received', description: 'Your request is with us. We will share updates here as we plan your event.' };
  }
}

export function trackingTimeline(status: CustomerTrackingStatus): TrackingTimelineItem[] {
  // Current state is not a status audit trail. Never infer acceptance, payment,
  // or skipped milestones from the final enquiry status.
  if (status.code === 'RECEIVED') return [
    { key: 'received', label: 'Request Received', state: 'current' },
    { key: 'review', label: 'Review Pending', state: 'upcoming' },
  ];
  return [
    { key: 'received', label: 'Request Received', state: 'complete' },
    { key: status.code.toLowerCase(), label: status.label, state: 'current' },
  ];
}

export function quotationLabel(status: string): string {
  switch (status) {
    case 'SENT': case 'VIEWED': return 'Quotation Ready';
    case 'ACCEPTED': return 'Quotation Accepted';
    case 'DECLINED': return 'Quotation Declined';
    case 'EXPIRED': return 'Quotation Expired';
    case 'CANCELLED': return 'Quotation Cancelled';
    default: return 'Not Ready';
  }
}
