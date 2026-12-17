import { getSupabase } from '../lib/supabase';
import type { PortfolioOverride } from '../data/portfolioOverrides';
export { applyPortfolioOverrides } from '../data/portfolioOverrides';
export type { PortfolioOverride } from '../data/portfolioOverrides';

export async function getPortfolioOverrides(): Promise<PortfolioOverride[]> {
  const client = getSupabase();
  if (!client) return [];
  const { data, error } = await client.from('portfolio_photo_overrides').select('photo_id,title,category,description');
  if (error) throw new Error('Portfolio edits could not be loaded.');
  return (data ?? []) as PortfolioOverride[];
}

export async function savePortfolioOverride(edit: PortfolioOverride): Promise<PortfolioOverride> {
  const client = getSupabase();
  if (!client) throw new Error('The gallery service is unavailable.');
  const { data, error } = await client.from('portfolio_photo_overrides').upsert(edit, { onConflict: 'photo_id' }).select('photo_id,title,category,description').single();
  if (error || !data) throw new Error('Unable to save portfolio photo details.');
  return data as PortfolioOverride;
}
