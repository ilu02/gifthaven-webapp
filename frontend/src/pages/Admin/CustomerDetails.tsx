import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmDialog, Feedback, formatDate } from '../../components/admin/AdminUI';
import { getCustomer, saveCustomerNote, deleteCustomerNote } from '../../services/customerService';
import { label } from '../../types/operations';
export default function CustomerDetails() {
  const { id = '' } = useParams();
  const [historyLimit, setHistoryLimit] = useState(30);
  const [enquiryLimit, setEnquiryLimit] = useState(30);
  const [noteLimit, setNoteLimit] = useState(30);
  const [data, setData] = useState<Awaited<ReturnType<typeof getCustomer>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState<string>();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const refresh = useCallback(async () => {
    setData(await getCustomer(id));
  }, [id]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    getCustomer(id)
      .then((d) => {
        if (active) setData(d);
      })
      .catch(() => {
        if (active) setError('Unable to load customer.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
      await refresh();
      setNote('');
      setEditing(undefined);
      setDeleting(null);
      setMessage('Customer notes updated.');
    } catch {
      setError('Unable to update customer notes.');
    } finally {
      setBusy(false);
    }
  }
  if (loading)
    return (
      <p className="admin-state" role="status">
        Loading customer history…
      </p>
    );
  if (!data) return <Feedback message={error || 'Customer unavailable.'} error />;
  const { customer: c, enquiries, quotations, notes } = data;
  const contact = (value: string | null) => {
    let digits = (value || '').replace(/\D/g, '');
    if (/^0\d{9}$/.test(digits)) digits = `260${digits.slice(1)}`;
    return /^[1-9]\d{8,14}$/.test(digits) ? digits : null;
  };
  const timeline = [
    ...enquiries.flatMap((e) => [
      {
        date: e.created_at,
        text: `${e.custom_event_type || e.event_type} enquiry submitted`,
        url: `/admin/enquiries/${e.id}`,
      },
      ...(e.completed_at
        ? [{ date: e.completed_at, text: 'Event completed', url: `/admin/events/${e.id}` }]
        : []),
    ]),
    ...quotations.flatMap((q) => [
      { date: q.created_at, text: `${q.quote_number} created`, url: `/admin/quotations/${q.id}` },
      ...(
        [
          ['sent_at', 'Quotation sent'],
          ['accepted_at', 'Quotation accepted'],
          ['declined_at', 'Quotation declined'],
        ] as const
      ).flatMap(([key, text]) => (q[key] ? [{ date: q[key]!, text, url: `/admin/quotations/${q.id}` }] : [])),
    ]),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Link to="/admin/customers">← Customers</Link>
      <div className="admin-page-heading">
        <div>
          <h1>{c.full_name}</h1>
          {c.enquiry_count > 1 && <p>Repeat customer · {c.enquiry_count} enquiries</p>}
        </div>
      </div>
      <Feedback message={error} error />
      <Feedback message={message} />
      <section className="admin-panel">
        <h2>Customer information</h2>
        <dl className="admin-definition-grid">
          <div>
            <dt>Phone</dt>
            <dd>{c.phone || 'Not provided'}</dd>
          </div>
          <div>
            <dt>WhatsApp</dt>
            <dd>{c.whatsapp || 'Not provided'}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{c.email || 'Not provided'}</dd>
          </div>
        </dl>
        <div className="admin-actions">
          {contact(c.whatsapp) && (
            <a
              className="admin-button secondary"
              href={`https://wa.me/${contact(c.whatsapp)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
          )}
          {contact(c.phone) && (
            <a className="admin-button secondary" href={`tel:+${contact(c.phone)}`}>
              Call
            </a>
          )}
          {c.email && (
            <a className="admin-button secondary" href={`mailto:${c.email}`}>
              Email
            </a>
          )}
        </div>
      </section>
      <section className="admin-panel">
        <h2>Enquiries & events</h2>
        <div className="ops-cards">
          {enquiries.slice(0, enquiryLimit).map((e) => (
            <article className="ops-card" key={e.id}>
              <h3>
                <Link to={`/admin/enquiries/${e.id}`}>{e.custom_event_type || e.event_type}</Link>
              </h3>
              <p>
                {formatDate(e.event_date)} · {label(e.status)}
              </p>
            </article>
          ))}
        </div>
        {enquiries.length > enquiryLimit && (
          <button className="admin-button secondary" onClick={() => setEnquiryLimit((n) => n + 30)}>
            Show more enquiries
          </button>
        )}
        {!enquiries.length && <p>No enquiries found.</p>}
      </section>
      <section className="admin-panel">
        <h2>Customer history</h2>
        <p className="admin-help">
          Recorded activity from enquiries and quotations. Older completed events may not have a completion
          timestamp.
        </p>
        <ol className="ops-timeline">
          {timeline.slice(0, historyLimit).map((a, i) => (
            <li key={`${a.url}-${a.text}-${i}`}>
              <time>{formatDate(a.date)}</time>
              <Link to={a.url}>{a.text}</Link>
            </li>
          ))}
        </ol>
        {timeline.length > historyLimit && (
          <button className="admin-button secondary" onClick={() => setHistoryLimit((n) => n + 30)}>
            Show more history
          </button>
        )}
        {!timeline.length && <p>No recorded activity.</p>}
      </section>
      <section className="admin-panel">
        <h2>Internal CRM notes</h2>
        <p>Visible to admins only.</p>
        <div className="ops-cards">
          {notes.slice(0, noteLimit).map((n) => (
            <article className="ops-card" key={n.id}>
              <p className="ops-preserve">{n.note}</p>
              <small>{formatDate(n.created_at)}</small>
              <div className="admin-actions">
                <button
                  className="admin-text-button"
                  onClick={() => {
                    setNote(n.note);
                    setEditing(n.id);
                  }}
                >
                  Edit
                </button>
                <button className="admin-text-button danger-text" onClick={() => setDeleting(n.id)}>
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
        {notes.length > noteLimit && (
          <button className="admin-button secondary" onClick={() => setNoteLimit((n) => n + 30)}>
            Show more notes
          </button>
        )}
        {!notes.length && <p>No customer notes yet.</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void action(() => saveCustomerNote(id, note, editing));
          }}
        >
          <label className="admin-field">
            {editing ? 'Edit note' : 'Add note'}
            <textarea required maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="admin-actions">
            <button className="admin-button" disabled={busy || !note.trim()}>
              Save note
            </button>
            {editing && (
              <button
                type="button"
                className="admin-button secondary"
                onClick={() => {
                  setEditing(undefined);
                  setNote('');
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>
      <ConfirmDialog
        open={!!deleting}
        title="Delete customer note?"
        description="This cannot be undone."
        confirmLabel="Delete note"
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void action(() => deleteCustomerNote(deleting!))}
      />
    </>
  );
}
