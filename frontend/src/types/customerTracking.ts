export type { CustomerUpdateType, CustomerTrackingData, CustomerTrackingStatus, TrackingTimelineItem, CustomerVisibleUpdate } from '../../../supabase/functions/_shared/tracking';

export interface CustomerUpdate {
  id: string;
  enquiry_id: string;
  message: string;
  update_type: string;
  created_by: string | null;
  created_at: string;
  visible_to_customer: boolean;
}

export interface TrackingAccess {
  reference: string;
  tracking_token: string;
  tracking_token_created_at: string;
}
