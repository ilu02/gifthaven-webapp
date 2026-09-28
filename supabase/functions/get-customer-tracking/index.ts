import { createClient } from 'npm:@supabase/supabase-js@2.117.1';
import { createTrackingHandler } from './handler.ts';

Deno.serve(createTrackingHandler(async (token) => {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Unavailable');
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc('customer_tracking_snapshot', { p_token: token });
  if (error) throw new Error('Unavailable');
  return data;
}));
