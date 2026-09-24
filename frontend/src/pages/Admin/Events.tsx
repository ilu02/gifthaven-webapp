import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Feedback, StatusBadge } from '../../components/admin/AdminUI';
import { getEvents } from '../../services/quotationService';
import type { UpcomingEvent } from '../../types/quotation';
import { formatCurrency, formatEventDate } from '../../utils/format';

type Filter = 'UPCOMING' | 'PAST' | 'COMPLETED' | 'CANCELLED';
export default function Events() {
  const [items, setItems] = useState<UpcomingEvent[]>([]);
  const [filter, setFilter] = useState<Filter>('UPCOMING');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; getEvents().then(data => { if (active) setItems(data); }).catch(() => { if (active) setError('Events could not be loaded.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const filtered = useMemo(() => items.filter(({ enquiry, daysUntil }) => filter === 'UPCOMING' ? enquiry.status === 'CONFIRMED' && daysUntil >= 0 : filter === 'PAST' ? enquiry.status === 'CONFIRMED' && daysUntil < 0 : enquiry.status === filter).sort((a,b) => filter === 'UPCOMING' ? a.enquiry.event_date.localeCompare(b.enquiry.event_date) : b.enquiry.event_date.localeCompare(a.enquiry.event_date)), [items, filter]);
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Confirmed celebrations</p><h1>Events</h1><p>Keep upcoming events and completed moments together.</p></div></div><section className="admin-panel"><div className="admin-filter-tabs" role="group" aria-label="Event filter">{(['UPCOMING','PAST','COMPLETED','CANCELLED'] as Filter[]).map(value => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value.charAt(0) + value.slice(1).toLowerCase()}</button>)}</div>{loading ? <div className="admin-state" role="status">Loading events…</div> : error ? <Feedback message={error} error /> : filtered.length ? <div className="admin-event-list">{filtered.map(({ enquiry, quotation, daysUntil }) => <article className="admin-event-card" key={enquiry.id}><div><p className="admin-kicker">{formatEventDate(enquiry.event_date)} · {enquiry.event_time || 'Time to confirm'}</p><h2>{enquiry.custom_event_type || enquiry.event_type}</h2><p>{enquiry.customer_name} · {enquiry.location} · {enquiry.guest_count ?? '—'} guests</p></div><div><StatusBadge status={enquiry.status} /><p>{quotation ? formatCurrency(quotation.total) : 'No accepted quotation'}</p><p>{daysUntil >= 0 ? `${daysUntil} day${daysUntil === 1 ? '' : 's'} away` : `${Math.abs(daysUntil)} days ago`}</p><Link to={`/admin/enquiries/${enquiry.id}`}>View event →</Link></div></article>)}</div> : <p className="admin-empty">No {filter.toLowerCase()} events.</p>}</section></>;
}
