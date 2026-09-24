import { getSupabase } from '../lib/supabase';
import type { SubmittedEnquiry } from '../types/enquiry';

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const maxInspirationFiles = 5;
export const maxInspirationBytes = 5 * 1024 * 1024;

export function validateInspirationImage(file: File): string | null {
  if (!extensions[file.type]) return 'Use JPG, PNG or WebP images.';
  if (file.size > maxInspirationBytes) return 'Each image must be 5 MB or smaller.';
  return null;
}

export function validateInspirationFiles(files: File[]): string | null {
  if (files.length > maxInspirationFiles) return 'Choose no more than five inspiration images.';
  return files.map(validateInspirationImage).find((error) => error !== null) ?? null;
}

export async function uploadInspirationImage(file: File, enquiry: SubmittedEnquiry): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Image uploads are not available.');
  const validationError = validateInspirationImage(file);
  if (validationError) throw new Error(validationError);

  // The random token segment proves the visitor owns this recent enquiry.
  // No customer name, contact detail or original filename enters the path.
  const path = `${enquiry.enquiryId}/${enquiry.uploadToken}/${crypto.randomUUID()}.${extensions[file.type]}`;
  const { error: uploadError } = await supabase.storage
    .from('event-inspiration')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw new Error('One of your images could not be uploaded.');

  const { error: recordError } = await supabase.rpc('attach_inspiration', {
    p_enquiry_id: enquiry.enquiryId,
    p_token: enquiry.uploadToken,
    p_path: path,
    p_original_filename: file.name,
  });
  if (recordError) throw new Error('One of your images could not be attached to your enquiry.');
}

export async function uploadInspirationImages(files: File[], enquiry: SubmittedEnquiry): Promise<number> {
  const validationError = validateInspirationFiles(files);
  if (validationError) throw new Error(validationError);

  let failed = 0;
  for (const file of files) {
    try { await uploadInspirationImage(file, enquiry); }
    catch { failed += 1; }
  }
  return failed;
}

export async function createInspirationSignedUrl(path: string): Promise<string> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Inspiration images are unavailable.');
  const { data, error } = await supabase.storage.from('event-inspiration').createSignedUrl(path, 60 * 60);
  if (error || !data) throw new Error('Unable to open an inspiration image.');
  return data.signedUrl;
}
