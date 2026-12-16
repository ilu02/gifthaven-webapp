import { getTaskDashboard } from '../../services/taskService';
import { getTaskSummaries } from '../../services/eventOperationsService';
import { label } from '../../types/operations';
import type { TaskSummary } from '../../types/operations';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Feedback, StatusBadge, formatDate } from '../../components/admin/AdminUI';
import { getDashboardStats, getRecentEnquiries } from '../../services/adminService';
import type { DashboardStats, Enquiry } from '../../types/database';
import { getEvents } from '../../services/quotationService';
import type { UpcomingEvent } from '../../types/quotation';
import { formatCurrency, formatEventDate } from '../../utils/format';

export default function Dashboard() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Awaited<ReturnType<typeof getTaskDashboard>> | null>(null);
  const [summaries, setSummaries] = useState<TaskSummary[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<Enquiry[]>([]);
  const [events, setEvents] = useState<UpcomingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([getDashboardStats(), getRecentEnquiries(), getEvents(), getTaskDashboard(), getTaskSummaries()]).then(([nextStats, nextRecent, nextEvents, nextTasks, nextSummaries]) => {
      if (active) { setTasks(nextTasks); setSummaries(nextSummaries); setStats(nextStats); setRecent(nextRecent); setEvents(nextEvents.filter(item => item.enquiry.status === 'CONFIRMED' && item.daysUntil >= 0).sort((a,b) => a.daysUntil - b.daysUntil)); }
    }).catch(() => { if (active) setError('Dashboard data could not be loaded. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Overview</p><h1>Dashboard</h1><p>Keep every celebration moving.</p></div><Link className="admin-button" to="/admin/enquiries">View all enquiries</Link></div>
    {loading ? <div className="admin-state" role="status">Loading dashboard…</div> : error ? <Feedback message={error} error /> : <>
      <section className="admin-panel"><div className="admin-panel-heading"><h2>Upcoming tasks</h2><Link to="/admin/tasks?overdue=true">Overdue tasks: {tasks?.overdue ?? 0} →</Link></div><p>Due in the next seven days.</p>{tasks?.upcoming.length ? <div className="ops-cards">{tasks.upcoming.map(t=><article className="ops-card" key={t.id}><h3>{t.title}</h3><p>{formatDate(t.due_date!)} · {t.enquiries.customer_name}</p><Link to={`/admin/events/${t.enquiry_id}`}>Open event →</Link></article>)}</div> : <p className="admin-empty">No upcoming tasks.</p>}</section>
      <section className="admin-stat-grid" aria-label="Enquiry counts">{(['NEW', 'REVIEWING', 'QUOTED', 'CONFIRMED', 'COMPLETED'] as const).map(status => <Link key={status} to={`/admin/enquiries?status=${status}`} className="admin-stat"><span>{status.charAt(0) + status.slice(1).toLowerCase()}</span><strong>{stats?.[status] ?? 0}</strong><small>View enquiries →</small></Link>)}</section>
      <section className="admin-panel"><div className="admin-panel-heading"><h2>Recent enquiries</h2><Link to="/admin/enquiries">See all →</Link></div>{recent.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Customer</th><th>Event</th><th>Event date</th><th>Submitted</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead><tbody>{recent.map(item => <tr className="admin-recent-enquiry-row" key={item.id} onClick={event => { if (!(event.target as HTMLElement).closest('a, button')) void navigate(`/admin/enquiries/${item.id}`); }}><td><Link to={`/admin/enquiries/${item.id}`} aria-label={`View enquiry from ${item.customer_name}`}>{item.customer_name}</Link></td><td>{item.custom_event_type || item.event_type}</td><td>{formatDate(item.event_date)}</td><td>{formatDate(item.created_at)}</td><td><StatusBadge status={item.status} /></td><td><Link to={`/admin/enquiries/${item.id}`}>View →</Link></td></tr>)}</tbody></table></div> : <p className="admin-empty">No enquiries yet. New customer requests will appear here.</p>}</section>
      <section className="admin-panel"><div className="admin-panel-heading"><h2>Upcoming events ({events.length})</h2><Link to="/admin/events">See all →</Link></div>{events.length ? <div className="admin-event-list">{events.slice(0,5).map(({ enquiry, quotation, daysUntil }) => <article className="admin-event-card" key={enquiry.id}><div><p className="admin-kicker">{formatEventDate(enquiry.event_date)} · {enquiry.event_time || 'Time to confirm'}</p><h2>{enquiry.custom_event_type || enquiry.event_type}</h2><p>{enquiry.customer_name} · {enquiry.location}</p></div><div><p>{quotation ? formatCurrency(quotation.total) : 'No quotation total'}</p><p>{daysUntil} days away · {label(enquiry.operational_status)}</p><p>{summaries.find(s=>s.enquiry_id===enquiry.id)?.done ?? 0} / {summaries.find(s=>s.enquiry_id===enquiry.id)?.total ?? 0} tasks complete</p><Link to={`/admin/events/${enquiry.id}`}>View event →</Link></div></article>)}</div> : <p className="admin-empty">No upcoming events.</p>}</section>
    </>}</>;
}
