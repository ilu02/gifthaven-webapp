import { createClient } from 'npm:@supabase/supabase-js@2';
import { allowedSiteOrigins } from './http.ts';

const configuredOrigin = Deno.env.get('PUBLIC_SITE_ORIGIN');
export function corsHeaders(request: Request): HeadersInit {
  const origin = request.headers.get('origin');
  const allowed = allowedSiteOrigins(configuredOrigin || Deno.env.get('PUBLIC_SITE_URL') || '', Deno.env.get('PUBLIC_SITE_ORIGINS') || '');
  return {
    ...(origin && allowed.has(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  };
}
export function json(request: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(request), 'Content-Type': 'application/json; charset=utf-8' } });
}
export function isToken(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}
export function adminClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Function configuration unavailable');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
export function resultObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
