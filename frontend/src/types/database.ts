export type EnquiryStatus = 'NEW' | 'REVIEWING' | 'QUOTED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface Service {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface Enquiry {
  id: string;
  customer_name: string;
  email: string | null;
  phone: string;
  whatsapp: string | null;
  event_type: string;
  custom_event_type: string | null;
  event_date: string;
  event_time: string | null;
  location: string;
  venue_name: string | null;
  venue_type: string | null;
  guest_count: number | null;
  budget: string | null;
  style: string | null;
  custom_style: string | null;
  colours: string | null;
  notes: string | null;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
}

export interface InspirationImage {
  id: string;
  enquiry_id: string;
  storage_path: string;
  original_filename: string | null;
  created_at: string;
}
