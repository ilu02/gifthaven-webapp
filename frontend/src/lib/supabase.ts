import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

function isValidSupabaseUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname));
  } catch { return false; }
}

export const isSupabaseConfigured = isValidSupabaseUrl(supabaseUrl) && Boolean(supabaseAnonKey);
let client: SupabaseClient | null = null;

/** A lazy singleton shared by all service modules. */
export function getSupabase(): SupabaseClient | null {
  if (!isValidSupabaseUrl(supabaseUrl) || !supabaseAnonKey) return null;
  client ??= createClient(supabaseUrl, supabaseAnonKey);
  return client;
}
