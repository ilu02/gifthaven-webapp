import { operationsClient as client, loadRows } from './operationsClient';
import type {
  ChecklistTemplate,
  EventRequirement,
  EventSupplier,
  RequirementInput,
  EventSupplierInput,
  OperationalEventStatus,
  TaskSummary,
} from '../types/operations';
export async function getOperations(id: string) {
  const [requirements, suppliers, templates] = await Promise.all([
    loadRows<EventRequirement>(
      (from, to) =>
        client()
          .from('event_requirements')
          .select('*', { count: 'exact' })
          .eq('enquiry_id', id)
          .order('created_at')
          .order('id')
          .range(from, to),
      'Unable to load requirements.',
    ),
    loadRows<EventSupplier>(
      (from, to) =>
        client()
          .from('event_suppliers')
          .select('*', { count: 'exact' })
          .eq('enquiry_id', id)
          .order('created_at')
          .order('id')
          .range(from, to),
      'Unable to load event suppliers.',
    ),
    loadRows<ChecklistTemplate>(
      (from, to) =>
        client()
          .from('checklist_templates')
          .select('id,name,titles', { count: 'exact' })
          .order('name')
          .order('id')
          .range(from, to),
      'Unable to load checklists.',
    ),
  ]);
  return { requirements, suppliers, templates };
}
export function getTaskSummaries(): Promise<TaskSummary[]> {
  return loadRows<TaskSummary>(
    (from, to) =>
      client()
        .from('event_task_summaries')
        .select('*', { count: 'exact' })
        .order('enquiry_id')
        .range(from, to),
    'Unable to load task progress.',
  );
}
export async function setOperationalStatus(id: string, status: OperationalEventStatus) {
  const { error } = await client()
    .from('enquiries')
    .update({ operational_status: status })
    .eq('id', id)
    .eq('status', 'CONFIRMED')
    .select('id')
    .single();
  if (error) throw new Error('Unable to save operational status.');
}
export async function saveRequirement(input: RequirementInput, id?: string) {
  const q = id
    ? client().from('event_requirements').update(input).eq('id', id)
    : client().from('event_requirements').insert(input);
  const { error } = await q.select('id').single();
  if (error) throw new Error('Unable to save requirement.');
}
export async function saveEventSupplier(input: EventSupplierInput, id?: string) {
  const q = id
    ? client().from('event_suppliers').update(input).eq('id', id)
    : client().from('event_suppliers').insert(input);
  const { error } = await q.select('id').single();
  if (error) throw new Error('Unable to save event supplier.');
}
export async function removeOperation(table: 'event_requirements' | 'event_suppliers', id: string) {
  const { error } = await client().from(table).delete().eq('id', id).select('id').single();
  if (error) throw new Error('Unable to remove entry.');
}
export async function saveTemplate(name: string, titles: string[], id?: string) {
  const input = { name: name.trim(), titles: titles.map((t) => t.trim()).filter(Boolean) };
  if (
    !input.name ||
    input.titles.length < 1 ||
    input.titles.length > 50 ||
    input.titles.some((t) => t.length > 180)
  )
    throw new Error('Use 1–50 task titles, each up to 180 characters.');
  const q = id
    ? client().from('checklist_templates').update(input).eq('id', id)
    : client().from('checklist_templates').insert(input);
  const { error } = await q.select('id').single();
  if (error) throw new Error('Unable to save checklist template.');
}
export async function applyTemplate(enquiryId: string, templateId: string): Promise<number> {
  const { data, error } = await client().rpc('apply_event_checklist', {
    p_enquiry_id: enquiryId,
    p_template_id: templateId,
  });
  if (error) throw new Error('Unable to apply checklist.');
  return Number(data);
}
