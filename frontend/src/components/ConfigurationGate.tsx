import type { ReactNode } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';

export default function ConfigurationGate({ children }: { children: ReactNode }) {
  if (import.meta.env.PROD && !isSupabaseConfigured) {
    console.error('GiftHeaven configuration error: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    return <main className="main-not-found" role="alert"><h1>Website temporarily unavailable.</h1><p>Please try again later.</p></main>;
  }
  return children;
}
