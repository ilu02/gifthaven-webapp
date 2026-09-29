import { isTrackingToken } from '../_shared/tracking.ts';
import { json, preflight, smallJson } from '../_shared/http.ts';

export interface NotificationDetails {
  customerName: string;
  email: string | null;
  message: string;
  reference: string;
  eventType: string;
  trackingToken: string;
  visible: boolean;
}

export interface NotificationDependencies {
  authorize: (jwt: string) => Promise<boolean>;
  siteUrl: string | undefined;
  configured: boolean;
  load: (id: string) => Promise<NotificationDetails | null>;
  claim: (id: string) => Promise<'CLAIMED' | 'ACCEPTED' | 'BUSY'>;
  send: (id: string, details: NotificationDetails, trackingUrl: string) => Promise<
    { status: 'ACCEPTED'; providerId: string } | { status: 'FAILED' | 'UNKNOWN' }
  >;
  record: (id: string, status: 'ACCEPTED' | 'FAILED' | 'UNKNOWN', providerId?: string) => Promise<void>;
}

export function publicSiteOrigin(value: string | undefined): string | null {
  try {
    if (!value) return null;
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    return url.origin;
  } catch { return null; }
}

export function createSendUpdateHandler(deps: NotificationDependencies) {
  return async (request: Request): Promise<Response> => {
    const reply = (body: unknown, status = 200) => json(body, status, request);
    const early = preflight(request);
    if (early) return early;
    const jwt = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!jwt) return reply({ error: 'Admin access required.' }, 401);
    try { if (!await deps.authorize(jwt)) return reply({ error: 'Admin access required.' }, 403); }
    catch { return reply({ error: 'Unable to verify admin access.' }, 503); }

    let input: Record<string, unknown>;
    try { input = await smallJson(request); }
    catch { return reply({ error: 'Unable to read this request.' }, 400); }
    // Recipients, messages and links supplied by callers are never used.
    if (typeof input.updateId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.updateId)) {
      return reply({ error: 'Choose a saved customer update.' }, 400);
    }
    const origin = publicSiteOrigin(deps.siteUrl);
    if (!deps.configured || !origin) return reply({ status: 'NOT_CONFIGURED', message: 'Email delivery requires configuration. Your saved update is still visible on the tracking page.' }, 503);
    try {
      const details = await deps.load(input.updateId);
      if (!details || !details.visible) return reply({ error: 'Customer update is unavailable.' }, 404);
      if (!details.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) return reply({ error: 'This customer does not have a valid email address.' }, 422);
      if (!isTrackingToken(details.trackingToken)) return reply({ error: 'The customer tracking link is unavailable.' }, 409);
      const claim = await deps.claim(input.updateId);
      if (claim === 'ACCEPTED') return reply({ status: 'ALREADY_ACCEPTED', message: 'This update was already accepted by the email provider.' });
      if (claim === 'BUSY') return reply({ error: 'An email attempt is pending or needs review. Check the delivery log before retrying.' }, 409);
      let delivery: Awaited<ReturnType<NotificationDependencies['send']>>;
      try { delivery = await deps.send(input.updateId, details, `${origin}/track/${details.trackingToken}`); }
      catch { delivery = { status: 'UNKNOWN' }; }
      await deps.record(input.updateId, delivery.status, delivery.status === 'ACCEPTED' ? delivery.providerId : undefined);
      if (delivery.status === 'ACCEPTED') return reply({ status: 'ACCEPTED', message: 'The email provider accepted this update. Inbox delivery is not yet confirmed.' });
      if (delivery.status === 'UNKNOWN') return reply({ error: 'Email delivery could not be confirmed. Check the delivery log before retrying.' }, 502);
      return reply({ error: 'The email provider did not accept this update. Your update remains saved.' }, 502);
    } catch {
      return reply({ error: 'Unable to send customer update. Your saved update has not been removed.' }, 503);
    }
  };
}
