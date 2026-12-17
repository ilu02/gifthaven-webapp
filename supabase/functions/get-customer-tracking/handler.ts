import { customerStatus, isTrackingToken, trackingTimeline, quotationLabel } from '../_shared/tracking.ts';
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
  let status = customerStatus(string(row.status));
  let quotation: CustomerTrackingData['quotation'] = null;
  if (row.quotation != null) {
    const quote = object(row.quotation);
    const quoteStatus = string(quote.status);
    if (!['SENT', 'VIEWED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED'].includes(quoteStatus)) throw new Error('Invalid quotation status');
    const path = string(quote.path);
    if (!/^\/quote\/[0-9a-f]{64}$/.test(path)) throw new Error('Invalid quotation link');
    quotation = { number: string(quote.number), status: quoteStatus, label: quotationLabel(quoteStatus), path };
    // Terminal enquiry states remain authoritative. Do not infer milestones.
    if (!['CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(string(row.status))) {
      const code = quoteStatus === 'SENT' || quoteStatus === 'VIEWED' ? 'QUOTATION_READY'
        : quoteStatus === 'ACCEPTED' ? 'QUOTATION_ACCEPTED'
        : quoteStatus === 'DECLINED' ? 'QUOTATION_DECLINED'
        : quoteStatus === 'EXPIRED' ? 'QUOTATION_EXPIRED' : 'CANCELLED';
      status = { code, label: quotation.label, description: 'You can view your quotation details below.' };
    }
  }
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
    quotation, payment: null, receipts: [],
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
