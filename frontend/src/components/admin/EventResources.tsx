import { useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog, Feedback } from './AdminUI';
import { saveRequirement, saveEventSupplier, removeOperation } from '../../services/eventOperationsService';
import { label, requirementStatuses, supplierStatuses } from '../../types/operations';
import type { EventRequirement, EventSupplier, Supplier } from '../../types/operations';
export default function EventResources({
  enquiryId,
  requirements,
  links,
  suppliers,
  onChange,
}: {
  enquiryId: string;
  requirements: EventRequirement[];
  links: EventSupplier[];
  suppliers: Supplier[];
  onChange: () => Promise<void>;
}) {
  const [limit, setLimit] = useState(30);
  const [req, setReq] = useState<EventRequirement | null>(null);
  const [link, setLink] = useState<EventSupplier | null>(null);
  const [form, setForm] = useState<'requirement' | 'supplier' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [remove, setRemove] = useState<{
    table: 'event_requirements' | 'event_suppliers';
    id: string;
  } | null>(null);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      setForm(null);
      setRemove(null);
      await onChange();
      setMessage('Event preparation saved.');
    } catch {
      setError('Unable to save event preparation.');
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) || '').trim();
    await run(() =>
      form === 'requirement'
        ? saveRequirement(
            {
              enquiry_id: enquiryId,
              category: str('category'),
              description: str('description'),
              quantity: Number(str('quantity')),
              status: str('status') as EventRequirement['status'],
              notes: str('notes') || null,
            },
            req?.id,
          )
        : saveEventSupplier(
            {
              enquiry_id: enquiryId,
              supplier_id: str('supplier_id'),
              purpose: str('purpose'),
              quoted_cost: str('quoted_cost') ? Number(str('quoted_cost')) : null,
              actual_cost: str('actual_cost') ? Number(str('actual_cost')) : null,
              status: str('status') as EventSupplier['status'],
              notes: str('notes') || null,
            },
            link?.id,
          ),
    );
  }
  return (
    <section className="admin-panel">
      <h2>Requirements & suppliers</h2>
      <p className="admin-help">
        Internal preparation and costs. Never shared on customer tracking or quotations.
      </p>
      <Feedback message={error} error />
      <Feedback message={message} />
      <div className="admin-actions">
        <button
          className="admin-button secondary"
          onClick={() => {
            setReq(null);
            setForm('requirement');
          }}
        >
          Add requirement
        </button>
        <button
          className="admin-button secondary"
          onClick={() => {
            setLink(null);
            setForm('supplier');
          }}
        >
          Add event supplier
        </button>
      </div>
      {form && (
        <form className="ops-form" key={`${form}-${req?.id}-${link?.id}`} onSubmit={(e) => void submit(e)}>
          <h3>{form === 'requirement' ? 'Requirement' : 'Event supplier'}</h3>
          {form === 'requirement' ? (
            <>
              <label className="admin-field">
                Category
                <input
                  name="category"
                  required
                  maxLength={80}
                  defaultValue={req?.category || 'Other'}
                  list="requirement-categories"
                />
              </label>
              <datalist id="requirement-categories">
                {['Décor', 'Furniture', 'Flowers', 'Transport', 'Printing', 'Equipment', 'Food', 'Other'].map(
                  (c) => (
                    <option key={c}>{c}</option>
                  ),
                )}
              </datalist>
              <label className="admin-field">
                Description
                <input name="description" required maxLength={500} defaultValue={req?.description} />
              </label>
              <label className="admin-field">
                Quantity
                <input
                  type="number"
                  name="quantity"
                  min="0.01"
                  max="9999999999"
                  step="0.01"
                  required
                  defaultValue={req?.quantity || 1}
                />
              </label>
              <label className="admin-field">
                Status
                <select name="status" defaultValue={req?.status || 'NEEDED'}>
                  {requirementStatuses.map((s) => (
                    <option key={s} value={s}>
                      {label(s)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label className="admin-field">
                Supplier
                <select name="supplier_id" required defaultValue={link?.supplier_id || ''}>
                  <option value="">Choose supplier</option>
                  {suppliers
                    .filter((s) => s.active || s.id === link?.supplier_id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {!s.active ? ' (inactive)' : ''}
                      </option>
                    ))}
                </select>
              </label>
              <label className="admin-field">
                Purpose
                <input name="purpose" required maxLength={180} defaultValue={link?.purpose} />
              </label>
              <div className="ops-fields">
                <label className="admin-field">
                  Quoted cost (internal)
                  <input
                    name="quoted_cost"
                    type="number"
                    min="0"
                    step="0.01"
                    max="9999999999"
                    defaultValue={link?.quoted_cost ?? ''}
                  />
                </label>
                <label className="admin-field">
                  Actual cost (internal)
                  <input
                    name="actual_cost"
                    type="number"
                    min="0"
                    step="0.01"
                    max="9999999999"
                    defaultValue={link?.actual_cost ?? ''}
                  />
                </label>
              </div>
              <label className="admin-field">
                Status
                <select name="status" defaultValue={link?.status || 'PLANNED'}>
                  {supplierStatuses.map((s) => (
                    <option key={s} value={s}>
                      {label(s)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label className="admin-field">
            Internal notes
            <textarea
              name="notes"
              maxLength={4000}
              defaultValue={(form === 'requirement' ? req?.notes : link?.notes) || ''}
            />
          </label>
          <div className="admin-actions">
            <button className="admin-button" disabled={busy}>
              Save
            </button>
            <button type="button" className="admin-button secondary" onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <h3>Requirements</h3>
      <div className="ops-cards">
        {requirements.slice(0, limit).map((r) => (
          <article className="ops-card" key={r.id}>
            <h4>{r.description}</h4>
            <p>
              {r.category} · Quantity {r.quantity} · {label(r.status)}
            </p>
            {r.notes && <p>{r.notes}</p>}
            <div className="admin-actions">
              <button
                className="admin-text-button"
                onClick={() => {
                  setReq(r);
                  setForm('requirement');
                }}
              >
                Edit
              </button>
              <button
                className="admin-text-button danger-text"
                onClick={() => setRemove({ table: 'event_requirements', id: r.id })}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
      {!requirements.length && <p className="admin-empty">No requirements for this event.</p>}
      <h3>Suppliers</h3>
      <div className="ops-cards">
        {links.slice(0, limit).map((s) => (
          <article className="ops-card" key={s.id}>
            <h4>{suppliers.find((p) => p.id === s.supplier_id)?.name || 'Supplier'}</h4>
            <p>
              {s.purpose} · {label(s.status)}
            </p>
            <p>
              Quoted: {s.quoted_cost ?? 'Not set'} · Actual: {s.actual_cost ?? 'Not set'}
            </p>
            {s.notes && <p>{s.notes}</p>}
            <div className="admin-actions">
              <button
                className="admin-text-button"
                onClick={() => {
                  setLink(s);
                  setForm('supplier');
                }}
              >
                Edit
              </button>
              <button
                className="admin-text-button danger-text"
                onClick={() => setRemove({ table: 'event_suppliers', id: s.id })}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
      {!links.length && (
        <p className="admin-empty">
          No suppliers for this event. Add suppliers in the supplier directory first.
        </p>
      )}
      {(requirements.length > limit || links.length > limit) && (
        <button className="admin-button secondary" onClick={() => setLimit((n) => n + 30)}>
          Show more requirements and suppliers
        </button>
      )}
      <ConfirmDialog
        open={!!remove}
        title="Remove entry?"
        description="This removes the entry from this event, not the supplier directory."
        confirmLabel="Remove"
        busy={busy}
        onCancel={() => setRemove(null)}
        onConfirm={() => void run(() => removeOperation(remove!.table, remove!.id))}
      />
    </section>
  );
}
