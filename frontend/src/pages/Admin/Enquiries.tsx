import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Feedback, StatusBadge, enquiryStatuses, formatDate } from '../../components/admin/AdminUI';
import { EVENT_TYPES } from '../../config/eventOptions';
import { getEnquiries } from '../../services/adminService';
import type { Enquiry, EnquiryStatus } from '../../types/database';

type SortOrder = 'newest' | 'oldest' | 'event-soonest' | 'event-latest';
export default function Enquiries() {
  const [items, setItems] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'ALL';
  const eventType = params.get('event') ?? 'ALL';
  const eventDate = params.get('date') ?? '';
  const sort = (params.get('sort') ?? 'newest') as SortOrder;
  useEffect(() => {
    let active = true;
    getEnquiries().then(data => { if (active) setItems(data); })
      .catch(() => { if (active) setError('Enquiries could not be loaded. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (!value || value === 'ALL' || (key === 'sort' && value === 'newest')) next.delete(key); else next.set(key, value);
    setParams(next);
  }
  const filtered = useMemo(() => items.filter(item => {
    const q = search.trim().toLowerCase();
    return (!q || [item.customer_name, item.phone, item.email, item.location, item.event_type, item.custom_event_type].some(value => value?.toLowerCase().includes(q)))
      && (status === 'ALL' || item.status === status)
      && (eventType === 'ALL' || item.event_type === eventType)
      && (!eventDate || item.event_date === eventDate);
  }).sort((a, b) => {
    if (sort === 'oldest') return a.created_at.localeCompare(b.created_at);
    if (sort === 'event-soonest') return a.event_date.localeCompare(b.event_date);
    if (sort === 'event-latest') return b.event_date.localeCompare(a.event_date);
    return b.created_at.localeCompare(a.created_at);
  }), [items, search, status, eventType, eventDate, sort]);
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Customer requests</p><h1>Enquiries</h1><p>Search, review and track incoming celebrations.</p></div><span className="admin-count">{filtered.length} shown</span></div>
    <section className="admin-panel"><div className="admin-filters"><label>Search<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, phone, email, location…" /></label><label>Status<select value={enquiryStatuses.includes(status as EnquiryStatus) ? status : 'ALL'} onChange={event => updateParam('status', event.target.value)}><option value="ALL">All statuses</option>{enquiryStatuses.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label>Event<select value={EVENT_TYPES.includes(eventType as typeof EVENT_TYPES[number]) ? eventType : 'ALL'} onChange={event => updateParam('event', event.target.value)}><option value="ALL">All events</option>{EVENT_TYPES.map(value => <option key={value}>{value}</option>)}</select></label><label>Event date<input type="date" value={eventDate} onChange={event => updateParam('date', event.target.value)} /></label><label>Sort<select value={['newest', 'oldest', 'event-soonest', 'event-latest'].includes(sort) ? sort : 'newest'} onChange={event => updateParam('sort', event.target.value)}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="event-soonest">Event date soonest</option><option value="event-latest">Event date latest</option></select></label><button type="button" className="admin-text-button" onClick={() => { setSearch(''); setParams(new URLSearchParams()); }}>Reset filters</button></div>
      {loading ? <div className="admin-state" role="status">Loading enquiries…</div> : error ? <Feedback message={error} error /> : !filtered.length ? <p className="admin-empty">{items.length ? 'No enquiries match your filters.' : 'No enquiries found.'}</p> : <><div className="admin-table-wrap admin-desktop-table"><table className="admin-table"><thead><tr><th>Customer</th><th>Event</th><th>Event date</th><th>Location</th><th>Guests</th><th>Budget</th><th>Status</th><th>Submitted</th><th><span className="sr-only">Action</span></th></tr></thead><tbody>{filtered.map(item => <tr key={item.id}><td><strong>{item.customer_name}</strong><small>{item.phone}</small></td><td>{item.custom_event_type || item.event_type}</td><td>{formatDate(item.event_date)}</td><td>{item.location}</td><td>{item.guest_count ?? '—'}</td><td>{item.budget || '—'}</td><td><StatusBadge status={item.status} /></td><td>{formatDate(item.created_at)}</td><td><Link to={`/admin/enquiries/${item.id}`}>View →</Link></td></tr>)}</tbody></table></div><div className="admin-mobile-cards">{filtered.map(item => <article className="admin-mobile-card" key={item.id}><div><h2>{item.customer_name}</h2><StatusBadge status={item.status} /></div><p>{item.custom_event_type || item.event_type} · {formatDate(item.event_date)}</p><p>{item.location} · {item.guest_count ?? '—'} guests</p><Link to={`/admin/enquiries/${item.id}`}>View request →</Link></article>)}</div></>}
    </section></>;
}
