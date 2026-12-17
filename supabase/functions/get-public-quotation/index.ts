import { adminClient, corsHeaders, isToken, json, resultObject } from '../_shared/quotation.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  try {
    const input: unknown = await request.json();
    const token = resultObject(input)?.token;
    if (!isToken(token)) return json(request, { error: 'This quotation link is invalid.' }, 404);
    const { data, error } = await adminClient().rpc('get_public_quotation', { p_token: token });
    if (error) { console.error('Public quotation lookup failed', error.code); return json(request, { error: 'Quotation could not be loaded.' }, 500); }
    const result = resultObject(data);
    if (!result || result.error === 'invalid') return json(request, { error: 'This quotation link is invalid.' }, 404);
    return json(request, result);
  } catch (error) {
    console.error('Public quotation request failed', error instanceof Error ? error.name : 'unknown');
    return json(request, { error: 'Quotation could not be loaded.' }, 500);
  }
});
