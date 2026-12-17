import { operationsClient as client, loadRows } from './operationsClient';
import type {
  EventTask,
  TaskInput,
  StaffProfile,
  TaskWithEvent,
  TaskStatus,
  TaskPriority,
} from '../types/operations';
import { localToday } from '../types/operations';
export async function getStaff(): Promise<StaffProfile[]> {
  const { data, error } = await client()
    .from('profiles')
    .select('id,full_name')
    .eq('role', 'admin')
    .order('full_name');
  if (error) throw new Error('Unable to load team members.');
  return data ?? [];
}
export function getEventTasks(id: string): Promise<EventTask[]> {
  return loadRows<EventTask>(
    (from, to) =>
      client()
        .from('event_tasks')
        .select('*', { count: 'exact' })
        .eq('enquiry_id', id)
        .order('sort_order')
        .order('created_at')
        .order('id')
        .range(from, to),
    'Unable to load tasks.',
  );
}
export async function saveTask(value: TaskInput, id?: string) {
  const { enquiry_id, title, description, status, priority, assigned_to, due_date, sort_order } = value;
  const input = {
    enquiry_id,
    title: title.trim(),
    description,
    status,
    priority,
    assigned_to,
    due_date,
    sort_order,
  };
  const query = id
    ? client().from('event_tasks').update(input).eq('id', id)
    : client().from('event_tasks').insert(input);
  const { error } = await query.select('id').single();
  if (error) throw new Error('Unable to save task.');
}
export async function deleteTask(id: string) {
  const { error } = await client().from('event_tasks').delete().eq('id', id).select('id').single();
  if (error) throw new Error('Unable to delete task.');
}
export interface TaskFilters {
  assigned?: string;
  status?: TaskStatus | '';
  priority?: TaskPriority | '';
  overdue?: boolean;
  due?: string;
}
export async function getTasks(filters: TaskFilters = {}, page = 0) {
  let query = client()
    .from('event_tasks')
    .select('*,enquiries!inner(customer_name,event_type,custom_event_type,status)', { count: 'exact' })
    .order('due_date', { nullsFirst: false })
    .order('id')
    .range(page * 30, page * 30 + 29);
  if (filters.assigned) query = query.eq('assigned_to', filters.assigned);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.priority) query = query.eq('priority', filters.priority);
  if (filters.due) query = query.lte('due_date', filters.due);
  if (filters.overdue) query = query.lt('due_date', localToday()).neq('status', 'DONE');
  const { data, error, count } = await query;
  if (error) throw new Error('Unable to load tasks.');
  return { items: (data ?? []) as TaskWithEvent[], count: count ?? 0 };
}
export async function getTaskDashboard() {
  const today = localToday();
  const end = new Date(`${today}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 7);
  const [overdue, upcoming] = await Promise.all([
    client()
      .from('event_tasks')
      .select('id,enquiries!inner(status)', { count: 'exact', head: true })
      .neq('status', 'DONE')
      .lt('due_date', today),
    client()
      .from('event_tasks')
      .select('*,enquiries!inner(customer_name,event_type,custom_event_type,status)')
      .neq('status', 'DONE')
      .gte('due_date', today)
      .lte('due_date', end.toISOString().slice(0, 10))
      .order('due_date')
      .limit(8),
  ]);
  if (overdue.error || upcoming.error) throw new Error('Unable to load upcoming tasks.');
  return { overdue: overdue.count ?? 0, upcoming: (upcoming.data ?? []) as TaskWithEvent[] };
}
