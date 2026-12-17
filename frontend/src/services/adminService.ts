import { getSupabase } from '../lib/supabase';
import type { DashboardStats, Enquiry, EnquiryStatus, InspirationImage, Service } from '../types/database';

const enquiryFields = 'id,customer_id,operational_status,completed_at,customer_name,email,phone,whatsapp,event_type,custom_event_type,event_date,event_time,event_end_time,location,venue_name,venue_type,guest_count,budget,style,custom_style,colours,notes,status,created_at,updated_at';
const serviceFields = 'id,name,slug,description,image_url,active,display_order,created_at,updated_at';

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error('The admin service is unavailable.');
  return supabase;
}

export async function getEnquiries(): Promise<Enquiry[]> {
  const { data, error } = await client().from('enquiries').select(enquiryFields).order('created_at', { ascending: false }).limit(1000);
  if (error) throw new Error('Enquiries could not be loaded.');
  return (data ?? []) as Enquiry[];
}

export async function getRecentEnquiries(): Promise<Enquiry[]> {
  const { data, error } = await client().from('enquiries').select(enquiryFields).order('created_at', { ascending: false }).limit(8);
  if (error) throw new Error('Recent enquiries could not be loaded.');
  return (data ?? []) as Enquiry[];
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const statuses: EnquiryStatus[] = ['NEW', 'REVIEWING', 'QUOTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];
  const counts = await Promise.all(statuses.map(async (status) => {
    const { count, error } = await client().from('enquiries').select('id', { count: 'exact', head: true }).eq('status', status);
    if (error) throw new Error('Dashboard statistics could not be loaded.');
    return count ?? 0;
  }));
  return Object.fromEntries(statuses.map((status, index) => [status, counts[index]])) as unknown as DashboardStats;
}

export async function getEnquiryById(id: string): Promise<{
  enquiry: Enquiry; selectedServices: Service[]; inspirationImages: InspirationImage[];
}> {
  const supabase = client();
  const { data, error } = await supabase.from('enquiries').select(enquiryFields).eq('id', id).maybeSingle();
  if (error || !data) throw new Error('This enquiry could not be loaded.');
  const [linksResult, imagesResult] = await Promise.all([
    supabase.from('enquiry_services').select('service_id').eq('enquiry_id', id),
    supabase.from('inspiration_images').select('id,enquiry_id,storage_path,original_filename,created_at').eq('enquiry_id', id).order('created_at'),
  ]);
  if (linksResult.error || imagesResult.error) throw new Error('Enquiry details could not be loaded.');
  const ids = (linksResult.data ?? []).map((row) => row.service_id as string);
  let selectedServices: Service[] = [];
  if (ids.length) {
    const { data: services, error: servicesError } = await supabase.from('services').select(serviceFields).in('id', ids);
    if (servicesError) throw new Error('Selected services could not be loaded.');
    selectedServices = (services ?? []) as Service[];
  }
  return { enquiry: data as Enquiry, selectedServices, inspirationImages: (imagesResult.data ?? []) as InspirationImage[] };
}

export async function updateEnquiryStatus(id: string, status: EnquiryStatus): Promise<Enquiry> {
  const { data, error } = await client().from('enquiries').update({ status }).eq('id', id).select(enquiryFields).single();
  if (error || !data) throw new Error('Unable to update status. Please try again.');
  return data as Enquiry;
}

export async function updateEventSchedule(id: string, values: Pick<Enquiry, 'event_date' | 'event_time' | 'event_end_time' | 'venue_name' | 'location' | 'guest_count'>): Promise<Enquiry> {
  const { data, error } = await client().from('enquiries').update(values).eq('id', id).select(enquiryFields).single();
  if (error || !data) throw new Error('Unable to update event schedule.');
  return data as Enquiry;
}

export type ServiceInput = Pick<Service, 'name' | 'slug' | 'description' | 'image_url' | 'active' | 'display_order'>;

export async function getAdminServices(): Promise<Service[]> {
  const { data, error } = await client().from('services').select(serviceFields)
    .order('display_order').order('name');
  if (error) throw new Error('Services could not be loaded.');
  return (data ?? []) as Service[];
}

export async function saveService(input: ServiceInput, id?: string): Promise<Service> {
  const query = id ? client().from('services').update(input).eq('id', id) : client().from('services').insert(input);
  const { data, error } = await query.select(serviceFields).single();
  if (error || !data) throw new Error(error?.code === '23505' ? 'That service name or slug is already in use.' : 'Unable to save service. Please try again.');
  return data as Service;
}
