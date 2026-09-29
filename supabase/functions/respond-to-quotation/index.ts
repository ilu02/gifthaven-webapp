import { adminClient, corsHeaders, isToken, json, resultObject } from '../_shared/quotation.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  try {
    const input: unknown = await request.json();
    const body = resultObject(input);
    if (!isToken(body?.token) || (body.action !== 'ACCEPT' && body.action !== 'DECLINE')) {
      return json(request, { error: 'Invalid quotation request.' }, 400);
    }
    const { data, error } = await adminClient().rpc('respond_public_quotation', { p_token: body.token, p_action: body.action });
    if (error) { console.error('Quotation response failed', error.code); return json(request, { error: 'Unable to respond to quotation.' }, 500); }
    const result = resultObject(data);
    if (!result) return json(request, { error: 'Unable to respond to quotation.' }, 500);
    if (result.error === 'invalid') return json(request, { error: 'This quotation link is invalid.' }, 404);
    if (result.error === 'expired') return json(request, { error: 'This quotation has expired.' }, 410);
    if (result.error === 'cancelled') return json(request, { error: 'This quotation is no longer available.' }, 410);
    if (result.error) return json(request, { error: 'This quotation can no longer be changed.' }, 409);
    return json(request, result);
  } catch (error) {
    console.error('Quotation response request failed', error instanceof Error ? error.name : 'unknown');
    return json(request, { error: 'Unable to respond to quotation.' }, 500);
  }
});
