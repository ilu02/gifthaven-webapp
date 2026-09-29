import { customerStatus, isTrackingToken, trackingTimeline } from '../_shared/tracking.ts';
import type { CustomerTrackingData, CustomerVisibleUpdate } from '../_shared/tracking.ts';
import { json, preflight, smallJson } from '../_shared/http.ts';

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid snapshot');
  return value as Record<string, unknown>;
}

function string(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Invalid snapshot');
  return value;
}

export function safeTrackingData(value: unknown): CustomerTrackingData {
  const row = object(value);
  const status = customerStatus(string(row.status));
  if (!Array.isArray(row.updates)) throw new Error('Invalid snapshot');
  const updates: CustomerVisibleUpdate[] = row.updates.map(value => {
    const update = object(value);
    return { id: string(update.id), type: string(update.type), message: string(update.message), createdAt: string(update.createdAt) };
  });
  if (row.guestCount !== null && (!Number.isInteger(row.guestCount) || typeof row.guestCount !== 'number')) throw new Error('Invalid snapshot');
  return {
    reference: string(row.reference), eventType: string(row.eventType),
    eventDate: string(row.eventDate), eventTime: row.eventTime === null ? null : string(row.eventTime),
    location: string(row.location), guestCount: row.guestCount as number | null,
    status, timeline: trackingTimeline(status), updates,
    quotation: null, payment: null, receipts: [],
  };
}

export function createTrackingHandler(loadSnapshot: (token: string) => Promise<unknown>) {
  return async (request: Request): Promise<Response> => {
    const reply = (body: unknown, status = 200) => json(body, status, request);
    const early = preflight(request);
    if (early) return early;
    let input: Record<string, unknown>;
    try { input = await smallJson(request); }
    catch { return reply({ error: 'Unable to read this request.' }, 400); }
    if (!isTrackingToken(input.token)) return reply({ error: 'This tracking link is invalid or no longer active.' }, 404);
    try {
      const snapshot = await loadSnapshot(input.token);
      if (!snapshot) return reply({ error: 'This tracking link is invalid or no longer active.' }, 404);
      return reply(safeTrackingData(snapshot));
    } catch {
      // Never log the request body, token, returned row, or database errors.
      return reply({ error: 'Unable to load your request. Please try again.' }, 503);
    }
  };
}
