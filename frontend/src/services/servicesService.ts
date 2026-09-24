import { getSupabase } from '../lib/supabase';
import type { Service } from '../types/database';

export async function getActiveServices(): Promise<Service[]> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('The enquiry service is not configured yet.');

  const { data, error } = await supabase
    .from('services')
    .select('id,name,slug,description,image_url,active,display_order,created_at,updated_at')
    .eq('active', true)
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw new Error('Services could not be loaded. Please try again.');
  return (data ?? []) as Service[];
}
