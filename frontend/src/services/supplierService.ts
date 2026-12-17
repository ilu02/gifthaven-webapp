import { operationsClient as client, loadRows } from './operationsClient';
import type { Supplier, SupplierInput } from '../types/operations';
export function getSuppliers(): Promise<Supplier[]> {
  return loadRows<Supplier>(
    (from, to) =>
      client().from('suppliers').select('*', { count: 'exact' }).order('name').order('id').range(from, to),
    'Unable to load suppliers.',
  );
}
export async function saveSupplier(input: SupplierInput, id?: string) {
  const query = id
    ? client().from('suppliers').update(input).eq('id', id)
    : client().from('suppliers').insert(input);
  const { error } = await query.select('id').single();
  if (error) throw new Error('Unable to update supplier.');
}
