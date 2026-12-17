import { getSupabase } from '../lib/supabase';
import type { EnquiryNote } from '../types/quotation';
const fields = 'id,enquiry_id,author_id,note,created_at,updated_at';
function client() { const supabase = getSupabase(); if (!supabase) throw new Error('Internal notes are unavailable.'); return supabase; }
export async function getEnquiryNotes(enquiryId: string): Promise<EnquiryNote[]> {
  const supabase = client();
  const { data, error } = await supabase.from('enquiry_notes').select(fields).eq('enquiry_id', enquiryId).order('created_at', { ascending: false });
  if (error) throw new Error('Internal notes could not be loaded.');
  const notes = (data ?? []) as EnquiryNote[];
  const authorIds = [...new Set(notes.map(note => note.author_id).filter((id): id is string => Boolean(id)))];
  if (!authorIds.length) return notes;
  const { data: authors, error: authorError } = await supabase.from('profiles').select('id,full_name').in('id', authorIds);
  if (authorError) throw new Error('Internal note authors could not be loaded.');
  const names = new Map((authors ?? []).map(author => [author.id, author.full_name]));
  return notes.map(note => ({ ...note, author_name: note.author_id ? names.get(note.author_id) || 'GiftHeaven Admin' : 'GiftHeaven Admin' }));
}
export async function createEnquiryNote(enquiryId: string, note: string): Promise<EnquiryNote> {
  const { data, error } = await client().from('enquiry_notes').insert({ enquiry_id: enquiryId, note: note.trim() }).select(fields).single();
  if (error || !data) throw new Error('Unable to add internal note.'); return data as EnquiryNote;
}
export async function updateEnquiryNote(id: string, note: string): Promise<EnquiryNote> {
  const { data, error } = await client().from('enquiry_notes').update({ note: note.trim() }).eq('id', id).select(fields).single();
  if (error || !data) throw new Error('Unable to update internal note.'); return data as EnquiryNote;
}
export async function deleteEnquiryNote(id: string): Promise<void> {
  const { error } = await client().from('enquiry_notes').delete().eq('id', id);
  if (error) throw new Error('Unable to delete internal note.');
}
