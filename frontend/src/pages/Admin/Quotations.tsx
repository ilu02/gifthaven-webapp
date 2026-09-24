import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Feedback, formatDate } from '../../components/admin/AdminUI';
import QuotationStatusBadge from '../../components/admin/QuotationStatusBadge';
import { getQuotations } from '../../services/quotationService';
import type { QuotationSummary } from '../../services/quotationService';
import type { QuotationStatus } from '../../types/quotation';
import { formatCurrency } from '../../utils/format';
const statuses: QuotationStatus[] = ['DRAFT','SENT','VIEWED','ACCEPTED','DECLINED','EXPIRED','CANCELLED'];
export default function Quotations() {
  const [items, setItems] = useState<QuotationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  useEffect(() => { let active = true; getQuotations().then(data => { if (active) setItems(data); }).catch(() => { if (active) setError('Quotations could not be loaded.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const filtered = useMemo(() => items.filter(item => (status === 'ALL' || item.quotation.status === status) && (!search.trim() || `${item.quotation.quote_number} ${item.customerName}`.toLowerCase().includes(search.trim().toLowerCase()))), [items, status, search]);
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Pricing & proposals</p><h1>Quotations</h1><p>Draft, share and track tailored event quotations.</p></div></div><section className="admin-panel"><div className="admin-filters"><label>Search<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Quote number or customer" /></label><label>Status<select value={status} onChange={event => setStatus(event.target.value)}><option value="ALL">All statuses</option>{statuses.map(value => <option key={value} value={value}>{value}</option>)}</select></label></div>{loading ? <div className="admin-state" role="status">Loading quotations…</div> : error ? <Feedback message={error} error /> : !filtered.length ? <p className="admin-empty">{items.length ? 'No quotations match your filters.' : 'No quotations found. Create one from an enquiry.'}</p> : <><div className="admin-table-wrap admin-desktop-table"><table className="admin-table"><thead><tr><th>Quote</th><th>Customer</th><th>Event</th><th>Total</th><th>Status</th><th>Created</th><th>Valid until</th><th>Action</th></tr></thead><tbody>{filtered.map(({ quotation:q, customerName, eventType }) => <tr key={q.id}><td>{q.quote_number}</td><td>{customerName}</td><td>{eventType}</td><td>{formatCurrency(q.total)}</td><td><QuotationStatusBadge status={q.status} /></td><td>{formatDate(q.created_at)}</td><td>{formatDate(q.valid_until)}</td><td><Link to={`/admin/quotations/${q.id}`}>View →</Link></td></tr>)}</tbody></table></div><div className="admin-mobile-cards">{filtered.map(({ quotation:q, customerName, eventType }) => <article className="admin-mobile-card" key={q.id}><div><h2>{q.quote_number}</h2><QuotationStatusBadge status={q.status} /></div><p>{customerName} · {eventType}</p><p>{formatCurrency(q.total)} · Valid {formatDate(q.valid_until)}</p><Link to={`/admin/quotations/${q.id}`}>View quotation →</Link></article>)}</div></>}</section></>;
}
