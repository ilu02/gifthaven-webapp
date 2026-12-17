import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Feedback, formatDate } from '../../components/admin/AdminUI';
import { getCustomers } from '../../services/customerService';
import type { CustomerSummary } from '../../types/operations';
export default function Customers() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<CustomerSummary[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      getCustomers(search, page)
        .then((d) => {
          if (active) {
            setItems(d.items);
            setCount(d.count);
          }
        })
        .catch(() => {
          if (active) setError('Unable to load customers.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, page]);
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-kicker">Customer relationships</p>
          <h1>Customers</h1>
          <p>Customer history and private notes, most recent activity first.</p>
        </div>
      </div>
      <section className="admin-panel">
        <label className="admin-field">
          Search name, phone, WhatsApp or email
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <Feedback message={error} error />
        {loading ? (
          <p role="status">Loading customers…</p>
        ) : (
          !error && (
            <>
              <div className="ops-cards ops-directory">
                {items.map((c) => (
                  <article className="ops-card" key={c.id}>
                    <h2>
                      <Link to={`/admin/customers/${c.id}`}>{c.full_name}</Link>
                    </h2>
                    {c.enquiry_count > 1 && <p className="admin-kicker">Repeat customer</p>}
                    <p>
                      {c.phone || 'No phone'}
                      <br />
                      {c.email || 'No email'}
                    </p>
                    <p>
                      {c.enquiry_count} enquiries · {c.confirmed_events} confirmed or completed events
                    </p>
                    <p>Last activity: {formatDate(c.last_activity)}</p>
                    <Link to={`/admin/customers/${c.id}`}>View customer →</Link>
                  </article>
                ))}
              </div>
              {!items.length && <p className="admin-empty">No customers found.</p>}
              <div className="admin-actions">
                <button
                  className="admin-button secondary"
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {page + 1} · {count} customers
                </span>
                <button
                  className="admin-button secondary"
                  disabled={(page + 1) * 30 >= count}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </>
          )
        )}
      </section>
    </>
  );
}
