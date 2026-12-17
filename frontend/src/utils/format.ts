export function formatCurrency(amount: number | string | null | undefined): string {
  const value = Number(amount ?? 0);
  return `K${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0)}`;
}
export function formatEventDate(date: string | null | undefined): string {
  if (!date) return 'Not set';
  const parsed = new Date(`${date.slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat('en-ZM', { day: 'numeric', month: 'long', year: 'numeric' }).format(parsed);
}
export function formatTimestamp(value: string | null | undefined): string {
  if (!value) return 'Not yet';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat('en-ZM', { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
}
export function daysUntil(date: string): number {
  const target = new Date(`${date.slice(0, 10)}T12:00:00`).getTime();
  const today = new Date(); today.setHours(12, 0, 0, 0);
  return Math.round((target - today.getTime()) / 86400000);
}
