export const responseHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store, private',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

export function allowedSiteOrigins(primary = '', additional = ''): Set<string> {
  const allowed = new Set(['http://127.0.0.1:5173', 'http://localhost:5173', 'http://127.0.0.1:5184']);
  for (const value of [primary, ...additional.split(',')].map(item => item.trim()).filter(Boolean).slice(0, 20)) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:') allowed.add(url.origin);
    } catch { /* invalid configuration never grants an origin */ }
  }
  return allowed;
}

function headers(request: Request): HeadersInit {
  const origin = request.headers.get('Origin');
  const runtime = globalThis as typeof globalThis & { Deno?: { env: { get(name: string): string | undefined } } };
  const configured = runtime.Deno?.env.get('PUBLIC_SITE_ORIGIN') || runtime.Deno?.env.get('PUBLIC_SITE_URL') || '';
  const allowed = allowedSiteOrigins(configured, runtime.Deno?.env.get('PUBLIC_SITE_ORIGINS') || '');
  return { ...responseHeaders, ...(origin && allowed.has(origin) ? { 'Access-Control-Allow-Origin': origin } : {}), Vary: 'Origin' };
}

export function json(body: unknown, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(body), { status, headers: request ? headers(request) : responseHeaders });
}

export async function smallJson(request: Request): Promise<Record<string, unknown>> {
  // Bound chunked bodies too; Content-Length alone is not a trustworthy limit.
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Invalid request');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) { await reader.cancel(); throw new Error('Invalid request'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid request');
  return value as Record<string, unknown>;
}

export function preflight(request: Request): Response | null {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(request) });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, request);
  return null;
}
