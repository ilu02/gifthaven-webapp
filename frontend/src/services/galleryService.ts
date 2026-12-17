import { getSupabase } from '../lib/supabase';
import type { GalleryImage } from '../types/database';

const fields = 'id,title,category,description,storage_path,featured,display_order,created_at,updated_at';
const mimeExtensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const maxBytes = 5 * 1024 * 1024;

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error('The gallery service is unavailable.');
  return supabase;
}

export type GalleryInput = Pick<GalleryImage, 'title' | 'category' | 'description' | 'featured' | 'display_order'>;

export function galleryImageUrl(path: string): string {
  return client().storage.from('gallery').getPublicUrl(path).data.publicUrl;
}

export async function getGalleryImages(): Promise<GalleryImage[]> {
  const { data, error } = await client().from('gallery_images').select(fields).order('display_order').order('created_at', { ascending: false });
  if (error) throw new Error('Gallery images could not be loaded.');
  return (data ?? []) as GalleryImage[];
}

export async function saveGalleryImage(input: GalleryInput, id: string): Promise<GalleryImage> {
  const { data, error } = await client().from('gallery_images').update(input).eq('id', id).select(fields).single();
  if (error || !data) throw new Error('Unable to save gallery details.');
  return data as GalleryImage;
}

export function validateGalleryImage(file: File): string | null {
  if (!mimeExtensions[file.type]) return 'Use a JPG, PNG or WebP image.';
  if (file.size > maxBytes) return 'The image must be 5 MB or smaller.';
  return null;
}

export async function uploadGalleryImage(file: File, input: GalleryInput): Promise<GalleryImage> {
  const validation = validateGalleryImage(file);
  if (validation) throw new Error(validation);
  const supabase = client();
  const path = `gallery/${crypto.randomUUID()}.${mimeExtensions[file.type]}`;
  const { error: uploadError } = await supabase.storage.from('gallery').upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw new Error('Unable to upload gallery image.');
  const { data, error } = await supabase.from('gallery_images').insert({ ...input, storage_path: path }).select(fields).single();
  if (error || !data) {
    const { error: cleanupError } = await supabase.storage.from('gallery').remove([path]);
    if (cleanupError) { console.error('Gallery upload cleanup failed', { path, cleanupError }); throw new Error('Image details could not be saved, and cleanup needs attention. Please contact technical support.'); }
    throw new Error('Unable to save gallery details. Please try again.');
  }
  return data as GalleryImage;
}

export async function deleteGalleryImage(image: GalleryImage): Promise<void> {
  const supabase = client();
  const { error: storageError } = await supabase.storage.from('gallery').remove([image.storage_path]);
  if (storageError) throw new Error('Unable to remove the gallery image. Please try again.');
  const { error: rowError } = await supabase.from('gallery_images').delete().eq('id', image.id);
  if (rowError) { console.error('Gallery metadata deletion failed after file removal', { id: image.id, rowError }); throw new Error('The file was removed, but its gallery entry remains. Please retry or contact technical support.'); }
}
