import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Feedback, StatusBadge, formatDate } from '../../components/admin/AdminUI';
import { getDashboardStats, getRecentEnquiries } from '../../services/adminService';
import type { DashboardStats, Enquiry } from '../../types/database';

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([getDashboardStats(), getRecentEnquiries()]).then(([nextStats, nextRecent]) => {
      if (active) { setStats(nextStats); setRecent(nextRecent); }
    }).catch(() => { if (active) setError('Dashboard data could not be loaded. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Overview</p><h1>Dashboard</h1><p>Keep every celebration moving.</p></div><Link className="admin-button" to="/admin/enquiries">View all enquiries</Link></div>
    {loading ? <div className="admin-state" role="status">Loading dashboard…</div> : error ? <Feedback message={error} error /> : <>
      <section className="admin-stat-grid" aria-label="Enquiry counts">{(['NEW', 'REVIEWING', 'QUOTED', 'CONFIRMED', 'COMPLETED'] as const).map(status => <Link key={status} to={`/admin/enquiries?status=${status}`} className="admin-stat"><span>{status.charAt(0) + status.slice(1).toLowerCase()}</span><strong>{stats?.[status] ?? 0}</strong><small>View enquiries →</small></Link>)}</section>
      <section className="admin-panel"><div className="admin-panel-heading"><h2>Recent enquiries</h2><Link to="/admin/enquiries">See all →</Link></div>{recent.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Customer</th><th>Event</th><th>Event date</th><th>Submitted</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead><tbody>{recent.map(item => <tr key={item.id}><td>{item.customer_name}</td><td>{item.custom_event_type || item.event_type}</td><td>{formatDate(item.event_date)}</td><td>{formatDate(item.created_at)}</td><td><StatusBadge status={item.status} /></td><td><Link to={`/admin/enquiries/${item.id}`}>View →</Link></td></tr>)}</tbody></table></div> : <p className="admin-empty">No enquiries yet. New customer requests will appear here.</p>}</section>
    </>}</>;
}
