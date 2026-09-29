import { useEffect, useRef } from 'react';
import type { EnquiryStatus } from '../../types/database';

export const enquiryStatuses: EnquiryStatus[] = ['NEW', 'REVIEWING', 'QUOTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];
export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not provided';
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat('en-ZM', { day: 'numeric', month: 'short', year: 'numeric' }).format(parsed);
}
export function StatusBadge({ status }: { status: EnquiryStatus }) {
  return <span className={`admin-badge status-${status.toLowerCase()}`}>{status.charAt(0) + status.slice(1).toLowerCase()}</span>;
}
export function Feedback({ message, error = false }: { message: string; error?: boolean }) {
  return message ? <p className={`admin-feedback${error ? ' error' : ''}`} role={error ? 'alert' : 'status'}>{message}</p> : null;
}
export function ConfirmDialog({ open, title, description, confirmLabel, busy, danger = true, onCancel, onConfirm }: {
  open: boolean; title: string; description: string; confirmLabel: string; busy?: boolean; danger?: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; if (!dialog) return; if (open && !dialog.open) dialog.showModal(); else if (!open && dialog.open) dialog.close(); }, [open]);
  return <dialog ref={ref} aria-label={title} className="admin-dialog" onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}><h2>{title}</h2><p>{description}</p><div className="admin-actions"><button type="button" className="admin-button secondary" onClick={onCancel} disabled={busy}>Go back</button><button type="button" className={`admin-button${danger ? ' danger' : ''}`} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button></div></dialog>;
}
export function ImageModal({ url, alt, onClose }: { url: string | null; alt: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; if (!dialog) return; if (url && !dialog.open) dialog.showModal(); else if (!url && dialog.open) dialog.close(); }, [url]);
  return <dialog ref={ref} className="admin-image-dialog" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === ref.current) onClose(); }}><button type="button" className="admin-image-close" onClick={onClose} aria-label="Close image">×</button>{url && <img src={url} alt={alt} />}</dialog>;
}
