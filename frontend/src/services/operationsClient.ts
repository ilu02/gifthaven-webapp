import { getSupabase } from '../lib/supabase';
export function operationsClient() {
  const client = getSupabase();
  if (!client) throw new Error('Operations are unavailable.');
  return client;
}

// Fetch complete per-customer/event collections without relying on the Data API's
// default row cap. Callers provide stable ordering; global lists stay paginated.
export async function loadRows<T>(
  load: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown; count: number | null }>,
  message: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error, count } = await load(rows.length, rows.length + 499);
    if (error || !Array.isArray(data)) throw new Error(message);
    rows.push(...(data as T[]));
    if (!data.length || (count !== null ? rows.length >= count : data.length < 500)) return rows;
  }
}
