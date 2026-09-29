import { getSupabase } from '../lib/supabase';

export interface BusinessSettings {
  id: string;
  business_name: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  instagram_url: string;
  tiktok_url: string;
  facebook_url: string;
  default_currency: string;
  quotation_terms: string;
  payment_instructions: string;
  default_deposit_type: 'NONE' | 'PERCENT' | 'FIXED';
  default_deposit_value: number;
  updated_at: string;
}

export const defaultBusinessSettings: BusinessSettings = {
  id: '00000000-0000-4000-8000-000000000001', business_name: 'GiftHeaven', tagline: '',
  phone: '', whatsapp: '', email: '', address: '', instagram_url: '', tiktok_url: '', facebook_url: '',
  default_currency: 'ZMW', quotation_terms: '', payment_instructions: '', default_deposit_type: 'NONE',
  default_deposit_value: 0, updated_at: '',
};

export async function getBusinessSettings(): Promise<BusinessSettings> {
  const client = getSupabase();
  if (!client) throw new Error('Business settings are unavailable.');
  const { data, error } = await client.from('business_settings').select('id,business_name,tagline,phone,whatsapp,email,address,instagram_url,tiktok_url,facebook_url,default_currency,quotation_terms,payment_instructions,default_deposit_type,default_deposit_value,updated_at').eq('id', defaultBusinessSettings.id).single();
  if (error || !data) throw new Error('Unable to load business settings.');
  return data as BusinessSettings;
}

export async function saveBusinessSettings(input: BusinessSettings): Promise<BusinessSettings> {
  const client = getSupabase();
  if (!client) throw new Error('Business settings are unavailable.');
  const { id: _id, updated_at: _updatedAt, ...values } = input;
  void _id; void _updatedAt;
  const { data, error } = await client.from('business_settings').update(values)
    .eq('id', defaultBusinessSettings.id).select('id,business_name,tagline,phone,whatsapp,email,address,instagram_url,tiktok_url,facebook_url,default_currency,quotation_terms,payment_instructions,default_deposit_type,default_deposit_value,updated_at').single();
  if (error || !data) throw new Error('Unable to save settings.');
  return data as BusinessSettings;
}
