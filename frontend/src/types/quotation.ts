import type { Enquiry } from './database';

export type QuotationStatus = 'DRAFT' | 'SENT' | 'VIEWED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED';
export interface Quotation {
  id: string;
  enquiry_id: string;
  quote_number: string;
  status: QuotationStatus;
  currency: 'ZMW';
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  customer_note: string | null;
  terms: string | null;
  valid_until: string | null;
  public_token: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  sent_at: string | null;
  viewed_at: string | null;
  accepted_at: string | null;
  declined_at: string | null;
}
export interface QuotationItem {
  id: string;
  quotation_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}
export interface QuotationStatusHistory {
  id: string;
  quotation_id: string;
  previous_status: QuotationStatus | null;
  new_status: QuotationStatus;
  changed_by: string | null;
  change_source: 'ADMIN' | 'CUSTOMER' | 'SYSTEM';
  created_at: string;
}
export interface EnquiryNote {
  id: string;
  enquiry_id: string;
  author_id: string | null;
  note: string;
  created_at: string;
  updated_at: string;
  author_name?: string;
}
export interface DraftItem {
  description: string;
  quantity: number;
  unit_price: number;
}
export interface DraftQuotationInput {
  items: DraftItem[];
  discount_amount: number;
  tax_amount: number;
  customer_note: string;
  terms: string;
  valid_until: string;
}
export interface PublicQuotation {
  quote_number: string;
  status: QuotationStatus;
  currency: 'ZMW';
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  customer_note: string | null;
  terms: string | null;
  valid_until: string | null;
  created_at: string;
  customer_name: string;
  event_type: string;
  event_date: string;
  event_time: string | null;
  location: string;
  items: Pick<QuotationItem, 'description' | 'quantity' | 'unit_price' | 'line_total'>[];
}
export interface AdminQuotationDetail {
  quotation: Quotation;
  enquiry: Enquiry;
  items: QuotationItem[];
  history: QuotationStatusHistory[];
}
export interface UpcomingEvent { enquiry: Enquiry; quotation: Quotation | null; daysUntil: number; }
