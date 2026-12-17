import { audit, configured, connection, db, redirectUri, sha256, siteUrl, tokenRequest } from '../_shared/googleCalendar.ts';

const destination = () => new URL('/admin/settings/integrations', siteUrl || 'http://localhost:5173');
function redirect(result: string) { const url = destination(); url.searchParams.set('google', result); return Response.redirect(url, 303); }

Deno.serve(async request => {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  if (!configured) return new Response('Calendar connection unavailable', { status: 503 });
  const query = new URL(request.url).searchParams;
  const state = query.get('state') || '';
  const code = query.get('code') || '';
  if (!/^[0-9a-f]{64}$/.test(state) || !code || code.length > 2048 || query.get('error')) return redirect('failed');
  const client = db();
  try {
    const hash = await sha256(state);
    const { data: row, error } = await client.from('google_oauth_states').delete().eq('state_hash', hash)
      .gt('expires_at', new Date().toISOString()).select('admin_id,pkce_verifier').maybeSingle();
    if (error || !row) return redirect('failed');
    const { data: profile } = await client.from('profiles').select('role').eq('id', row.admin_id).maybeSingle();
    if (profile?.role !== 'admin') return redirect('failed');
    const tokens = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: row.pkce_verifier });
    if (!tokens.refresh_token) return redirect('failed');
    const identity = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` }, signal: AbortSignal.timeout(15000),
    });
    if (!identity.ok) return redirect('failed');
    const info: unknown = await identity.json();
    if (!info || typeof info !== 'object' || !('email' in info) || typeof info.email !== 'string') return redirect('failed');
    const previous = await connection();
    const { data: secretId, error: secretError } = await client.rpc('calendar_vault_create', { p_secret: tokens.refresh_token });
    if (secretError || !secretId) return redirect('failed');
    const { error: saveError } = await client.from('google_calendar_connections').upsert({
      ...(previous ? { id: previous.id } : {}), singleton: true, connected_by: row.admin_id,
      google_account_email: info.email, refresh_secret_id: secretId,
      selected_calendar_id: null, selected_calendar_name: null, sync_enabled: false,
    }, { onConflict: 'singleton' });
    if (saveError) { await client.rpc('calendar_vault_delete', { p_id: secretId }); return redirect('failed'); }
    if (previous) await client.rpc('calendar_vault_delete', { p_id: previous.refresh_secret_id });
    await audit('CALENDAR_CONNECTED');
    return redirect('connected');
  } catch { return redirect('failed'); }
});
