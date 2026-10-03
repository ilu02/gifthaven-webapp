import type { Enquiry } from './database';
export const taskStatuses = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE'] as const;
export const taskPriorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
export const operationalStatuses = ['NOT_STARTED', 'PLANNING', 'IN_PROGRESS', 'READY', 'COMPLETED'] as const;
export const supplierStatuses = ['PLANNED', 'CONTACTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;
export const requirementStatuses = ['NEEDED', 'ORDERED', 'AVAILABLE', 'READY', 'USED'] as const;
export type TaskStatus = (typeof taskStatuses)[number];
export type TaskPriority = (typeof taskPriorities)[number];
export type OperationalEventStatus = (typeof operationalStatuses)[number];
export interface Customer {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  created_at: string;
  updated_at: string;
}
export interface CustomerSummary extends Customer {
  enquiry_count: number;
  confirmed_events: number;
  last_activity: string;
}
export interface CustomerNote {
  id: string;
  customer_id: string;
  author_id: string | null;
  note: string;
  created_at: string;
  updated_at: string;
}
export interface StaffProfile {
  id: string;
  full_name: string | null;
}
export interface EventTask {
  id: string;
  enquiry_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assigned_to: string | null;
  due_date: string | null;
  sort_order: number;
  completed_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}
export type TaskInput = Pick<
  EventTask,
  'enquiry_id' | 'title' | 'description' | 'status' | 'priority' | 'assigned_to' | 'due_date' | 'sort_order'
>;
export interface TaskWithEvent extends EventTask {
  enquiries: Pick<Enquiry, 'customer_name' | 'event_type' | 'custom_event_type' | 'status'>;
}
export interface Supplier {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  category: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}
export type SupplierInput = Omit<Supplier, 'id' | 'created_at' | 'updated_at'>;
export interface EventSupplier {
  id: string;
  enquiry_id: string;
  supplier_id: string;
  purpose: string;
  quoted_cost: number | null;
  actual_cost: number | null;
  status: (typeof supplierStatuses)[number];
  notes: string | null;
}
export type EventSupplierInput = Omit<EventSupplier, 'id'>;
export interface EventRequirement {
  id: string;
  enquiry_id: string;
  category: string;
  description: string;
  quantity: number;
  status: (typeof requirementStatuses)[number];
  notes: string | null;
}
export type RequirementInput = Omit<EventRequirement, 'id'>;
export interface ChecklistTemplate {
  id: string;
  name: string;
  titles: string[];
}
export interface TaskSummary {
  enquiry_id: string;
  total: number;
  done: number;
}
export const label = (value: string) =>
  value
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/^./, (c) => c.toUpperCase());
export function localToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lusaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
export function isOverdue(task: Pick<EventTask, 'status' | 'due_date'>, today = localToday()): boolean {
  return task.status !== 'DONE' && Boolean(task.due_date && task.due_date < today);
}
