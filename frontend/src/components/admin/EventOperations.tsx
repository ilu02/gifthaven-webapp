import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Feedback } from './AdminUI';
import TaskChecklist from './TaskChecklist';
import EventResources from './EventResources';
import { getEventTasks, getStaff } from '../../services/taskService';
import { getSuppliers } from '../../services/supplierService';
import {
  getOperations,
  setOperationalStatus,
  applyTemplate,
  saveTemplate,
} from '../../services/eventOperationsService';
import { operationalStatuses, label } from '../../types/operations';
import type { Enquiry } from '../../types/database';
import type { EventTask, StaffProfile, Supplier, OperationalEventStatus } from '../../types/operations';
export default function EventOperations({
  enquiry,
  onUpdated,
}: {
  enquiry: Enquiry;
  onUpdated: (e: Enquiry) => void;
}) {
  const [tasks, setTasks] = useState<EventTask[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [data, setData] = useState<Awaited<ReturnType<typeof getOperations>> | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<OperationalEventStatus>(enquiry.operational_status || 'NOT_STARTED');
  const [template, setTemplate] = useState('');
  const refresh = useCallback(async () => {
    const [nextTasks, nextData] = await Promise.all([getEventTasks(enquiry.id), getOperations(enquiry.id)]);
    setTasks(nextTasks);
    setData(nextData);
  }, [enquiry.id]);
  useEffect(() => {
    let active = true;
    Promise.all([getEventTasks(enquiry.id), getOperations(enquiry.id), getStaff(), getSuppliers()])
      .then(([t, d, p, s]) => {
        if (active) {
          setTasks(t);
          setData(d);
          setStaff(p);
          setSuppliers(s);
        }
      })
      .catch(() => {
        if (active) setError('Unable to load event preparation.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [enquiry.id]);
  useEffect(() => setStatus(enquiry.operational_status || 'NOT_STARTED'), [enquiry.operational_status]);
  async function action(fn: () => Promise<void>, message: string) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await fn();
      await refresh();
      setMessage(message);
    } catch {
      setError('Unable to save event preparation.');
    } finally {
      setBusy(false);
    }
  }
  async function templateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const form = e.currentTarget;
    await action(async () => {
      await saveTemplate(String(f.get('name')), String(f.get('titles')).split('\n'), template || undefined);
      form.reset();
      setTemplate('');
    }, 'Checklist template saved.');
  }
  if (loading)
    return (
      <section className="admin-panel" role="status">
        Loading event preparation…
      </section>
    );
  if (!data)
    return (
      <section className="admin-panel">
        <Feedback message={error} error />
      </section>
    );
  const done = tasks.filter((t) => t.status === 'DONE').length;
  return (
    <>
      <section className="admin-panel">
        <p className="admin-kicker">Internal event operations</p>
        <h2>Preparation progress</h2>
        <Feedback message={error} error />
        <Feedback message={message} />
        <div className="ops-summary">
          <p>
            <strong>
              {done} / {tasks.length}
            </strong>{' '}
            tasks complete
          </p>
          <p>
            <strong>
              {data.suppliers.filter((s) => s.status === 'CONFIRMED' || s.status === 'COMPLETED').length}
            </strong>{' '}
            suppliers confirmed or completed
          </p>
          <p>
            <strong>
              {data.requirements.filter((r) => r.status === 'READY' || r.status === 'USED').length}
            </strong>{' '}
            requirements ready or used
          </p>
        </div>
        <progress aria-label="Completed preparation tasks" value={done} max={tasks.length || 1} />
        <p>Readiness is an admin decision, separate from checklist completion.</p>
        <label className="admin-field">
          Operational status
          <select
            value={status}
            disabled={enquiry.status !== 'CONFIRMED'}
            onChange={(e) => setStatus(e.target.value as OperationalEventStatus)}
          >
            {operationalStatuses.map((s) => (
              <option key={s} value={s} disabled={s === 'COMPLETED'}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
        <button
          className="admin-button"
          disabled={busy || enquiry.status !== 'CONFIRMED'}
          onClick={() =>
            void action(async () => {
              await setOperationalStatus(enquiry.id, status);
              onUpdated({ ...enquiry, operational_status: status });
            }, 'Operational status saved.')
          }
        >
          Save operational status
        </button>
        <p className="admin-help">
          Use the event status control to complete an event. Incomplete tasks will be highlighted before
          confirmation.
        </p>
      </section>
      <TaskChecklist enquiryId={enquiry.id} tasks={tasks} staff={staff} onChange={refresh} />
      <section className="admin-panel">
        <h2>Reusable checklists</h2>
        <label className="admin-field">
          Template
          <select value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="">New template</option>
            {data.templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="admin-button secondary"
          disabled={!template || busy || enquiry.status !== 'CONFIRMED'}
          onClick={() =>
            void action(async () => {
              const count = await applyTemplate(enquiry.id, template);
              setMessage(`${count} tasks added.`);
            }, 'Checklist applied. Existing task titles were kept.')
          }
        >
          Apply to this event
        </button>
        <details className="ops-template">
          <summary>Create or edit template</summary>
          <form key={template} onSubmit={(e) => void templateSubmit(e)}>
            <label className="admin-field">
              Template name
              <input
                name="name"
                required
                maxLength={120}
                defaultValue={data.templates.find((t) => t.id === template)?.name || ''}
              />
            </label>
            <label className="admin-field">
              Task titles, one per line (up to 50)
              <textarea
                name="titles"
                required
                rows={5}
                maxLength={9050}
                defaultValue={data.templates.find((t) => t.id === template)?.titles.join('\n') || ''}
              />
            </label>
            <button className="admin-button" disabled={busy}>
              Save template
            </button>
          </form>
        </details>
      </section>
      <EventResources
        enquiryId={enquiry.id}
        requirements={data.requirements}
        links={data.suppliers}
        suppliers={suppliers}
        onChange={refresh}
      />
    </>
  );
}
