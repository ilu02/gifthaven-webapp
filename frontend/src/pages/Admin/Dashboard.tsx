import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Feedback, StatusBadge, formatDate } from '../../components/admin/AdminUI';
import { getDashboardStats, getRecentEnquiries } from '../../services/adminService';
import type { DashboardStats, Enquiry } from '../../types/database';
import { getEvents } from '../../services/quotationService';
import type { UpcomingEvent } from '../../types/quotation';
import { formatCurrency, formatEventDate } from '../../utils/format';

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<Enquiry[]>([]);
  const [events, setEvents] = useState<UpcomingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([getDashboardStats(), getRecentEnquiries(), getEvents()]).then(([nextStats, nextRecent, nextEvents]) => {
      if (active) { setStats(nextStats); setRecent(nextRecent); setEvents(nextEvents.filter(item => item.enquiry.status === 'CONFIRMED' && item.daysUntil >= 0).sort((a,b) => a.daysUntil - b.daysUntil)); }
    }).catch(() => { if (active) setError('Dashboard data could not be loaded. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Overview</p><h1>Dashboard</h1><p>Keep every celebration moving.</p></div><Link className="admin-button" to="/admin/enquiries">View all enquiries</Link></div>
    {loading ? <div className="admin-state" role="status">Loading dashboard…</div> : error ? <Feedback message={error} error /> : <>
      <section className="admin-stat-grid" aria-label="Enquiry counts">{(['NEW', 'REVIEWING', 'QUOTED', 'CONFIRMED', 'COMPLETED'] as const).map(status => <Link key={status} to={`/admin/enquiries?status=${status}`} className="admin-stat"><span>{status.charAt(0) + status.slice(1).toLowerCase()}</span><strong>{stats?.[status] ?? 0}</strong><small>View enquiries →</small></Link>)}</section>
      <section className="admin-panel"><div className="admin-panel-heading"><h2>Recent enquiries</h2><Link to="/admin/enquiries">See all →</Link></div>{recent.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Customer</th><th>Event</th><th>Event date</th><th>Submitted</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead><tbody>{recent.map(item => <tr key={item.id}><td>{item.customer_name}</td><td>{item.custom_event_type || item.event_type}</td><td>{formatDate(item.event_date)}</td><td>{formatDate(item.created_at)}</td><td><StatusBadge status={item.status} /></td><td><Link to={`/admin/enquiries/${item.id}`}>View →</Link></td></tr>)}</tbody></table></div> : <p className="admin-empty">No enquiries yet. New customer requests will appear here.</p>}</section>
      <section className="admin-panel"><div className="admin-panel-heading"><h2>Upcoming events ({events.length})</h2><Link to="/admin/events">See all →</Link></div>{events.length ? <div className="admin-event-list">{events.slice(0,5).map(({ enquiry, quotation, daysUntil }) => <article className="admin-event-card" key={enquiry.id}><div><p className="admin-kicker">{formatEventDate(enquiry.event_date)} · {enquiry.event_time || 'Time to confirm'}</p><h2>{enquiry.custom_event_type || enquiry.event_type}</h2><p>{enquiry.customer_name} · {enquiry.location}</p></div><div><p>{quotation ? formatCurrency(quotation.total) : 'No quotation total'}</p><p>{daysUntil} days away</p><Link to={`/admin/enquiries/${enquiry.id}`}>View event →</Link></div></article>)}</div> : <p className="admin-empty">No upcoming events.</p>}</section>
    </>}</>;
}
