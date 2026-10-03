import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Feedback } from '../../components/admin/AdminUI';
import { getSuppliers, saveSupplier } from '../../services/supplierService';
import type { Supplier } from '../../types/operations';
export default function Suppliers() {
  const [items, setItems] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [show, setShow] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => {
    let active = true;
    getSuppliers()
      .then((d) => {
        if (active) setItems(d);
      })
      .catch(() => {
        if (active) setError('Unable to load suppliers.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      setItems(await getSuppliers());
      setShow(false);
      setMessage('Supplier saved.');
    } catch {
      setError('Unable to update supplier.');
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (key: string) => String(f.get(key) || '').trim() || null;
    await run(() =>
      saveSupplier(
        {
          name: text('name')!,
          contact_person: text('contact_person'),
          phone: text('phone'),
          email: text('email'),
          category: text('category'),
          notes: text('notes'),
          active: f.has('active'),
        },
        editing?.id,
      ),
    );
  }
  const filtered = items.filter((s) =>
    `${s.name} ${s.category || ''} ${s.contact_person || ''}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-kicker">Internal directory</p>
          <h1>Suppliers</h1>
          <p>Contacts and requirements for each celebration.</p>
        </div>
        <button
          className="admin-button"
          onClick={() => {
            setEditing(null);
            setShow(true);
          }}
        >
          Add supplier
        </button>
      </div>
      <Feedback message={error} error />
      <Feedback message={message} />
      {show && (
        <section className="admin-panel">
          <form key={editing?.id || 'new'} onSubmit={(e) => void submit(e)}>
            <h2>{editing ? 'Edit supplier' : 'New supplier'}</h2>
            <div className="ops-fields">
              {(['name', 'contact_person', 'phone', 'email', 'category'] as const).map((k) => (
                <label className="admin-field" key={k}>
                  {
                    {
                      name: 'Supplier name',
                      contact_person: 'Contact person',
                      phone: 'Phone',
                      email: 'Email',
                      category: 'Category',
                    }[k]
                  }
                  <input
                    name={k}
                    type={k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text'}
                    required={k === 'name'}
                    maxLength={k === 'email' ? 254 : k === 'phone' ? 32 : k === 'category' ? 80 : 180}
                    defaultValue={editing?.[k] || ''}
                  />
                </label>
              ))}
            </div>
            <label className="admin-field">
              Internal notes
              <textarea name="notes" maxLength={4000} defaultValue={editing?.notes || ''} />
            </label>
            <label className="ops-check">
              <input type="checkbox" name="active" defaultChecked={editing?.active ?? true} /> Active supplier
            </label>
            <div className="admin-actions">
              <button className="admin-button" disabled={busy}>
                Save supplier
              </button>
              <button type="button" className="admin-button secondary" onClick={() => setShow(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}
      <section className="admin-panel">
        <label className="admin-field">
          Search suppliers
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        {loading ? (
          <p role="status">Loading suppliers…</p>
        ) : (
          <>
            <div className="ops-cards ops-directory">
              {filtered.slice(page * 30, page * 30 + 30).map((s) => (
                <article className="ops-card" key={s.id}>
                  <h2>{s.name}</h2>
                  <p>
                    {s.category || 'Other'} · {s.active ? 'Active' : 'Inactive'}
                  </p>
                  <p>
                    {s.contact_person}
                    <br />
                    {s.phone}
                    <br />
                    {s.email}
                  </p>
                  {s.notes && <p className="ops-preserve">{s.notes}</p>}
                  <div className="admin-actions">
                    <button
                      className="admin-text-button"
                      onClick={() => {
                        setEditing(s);
                        setShow(true);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="admin-text-button"
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          saveSupplier(
                            {
                              name: s.name,
                              contact_person: s.contact_person,
                              phone: s.phone,
                              email: s.email,
                              category: s.category,
                              notes: s.notes,
                              active: !s.active,
                            },
                            s.id,
                          ),
                        )
                      }
                    >
                      {s.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {!filtered.length && <p className="admin-empty">No suppliers added or matching this search.</p>}
            <div className="admin-actions">
              <button
                className="admin-button secondary"
                disabled={!page}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span>Page {page + 1}</span>
              <button
                className="admin-button secondary"
                disabled={(page + 1) * 30 >= filtered.length}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
