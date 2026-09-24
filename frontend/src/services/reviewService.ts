import { getSupabase } from '../lib/supabase';
import type { Review } from '../types/database';

const fields = 'id,customer_name,review,rating,approved,created_at';
function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Reviews are unavailable.');
  return supabase;
}

export async function getReviews(): Promise<Review[]> {
  const { data, error } = await client().from('reviews').select(fields).order('created_at', { ascending: false });
  if (error) throw new Error('Reviews could not be loaded.');
  return (data ?? []) as Review[];
}

export async function getApprovedReviews(): Promise<Review[]> {
  const { data, error } = await client().from('reviews').select(fields).eq('approved', true).order('created_at', { ascending: false }).limit(3);
  if (error) throw new Error('Reviews could not be loaded.');
  return (data ?? []) as Review[];
}

export type ReviewInput = Pick<Review, 'customer_name' | 'review' | 'rating' | 'approved'>;
export async function createReview(input: ReviewInput): Promise<Review> {
  const { data, error } = await client().from('reviews').insert(input).select(fields).single();
  if (error || !data) throw new Error('Unable to add review.');
  return data as Review;
}

export async function setReviewApproval(id: string, approved: boolean): Promise<Review> {
  const { data, error } = await client().from('reviews').update({ approved }).eq('id', id).select(fields).single();
  if (error || !data) throw new Error('Unable to update review.');
  return data as Review;
}

export async function deleteReview(id: string): Promise<void> {
  const { error } = await client().from('reviews').delete().eq('id', id);
  if (error) throw new Error('Unable to delete review.');
}
