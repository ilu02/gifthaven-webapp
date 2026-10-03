import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Feedback, formatDate } from '../../components/admin/AdminUI';
import { getStaff, getTasks } from '../../services/taskService';
import { taskStatuses, taskPriorities, label, isOverdue } from '../../types/operations';
import type { StaffProfile, TaskWithEvent, TaskStatus, TaskPriority } from '../../types/operations';
export default function Tasks() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [assigned, setAssigned] = useState('');
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [priority, setPriority] = useState<TaskPriority | ''>('');
  const [due, setDue] = useState('');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<TaskWithEvent[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [staffError, setStaffError] = useState('');
  const overdue = params.get('overdue') === 'true';
  useEffect(() => {
    let active = true;
    getStaff()
      .then((d) => {
        if (active) setStaff(d);
      })
      .catch(() => {
        if (active) setStaffError('Unable to load task assignments.');
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getTasks({ assigned, status, priority, due, overdue }, page)
      .then((d) => {
        if (active) {
          setItems(d.items);
          setCount(d.count);
        }
      })
      .catch(() => {
        if (active) setError('Unable to load tasks.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [assigned, status, priority, due, overdue, page]);
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-kicker">Across all events</p>
          <h1>Tasks</h1>
          <p>Deadlines and responsibilities. Open an event to edit its checklist.</p>
        </div>
        <button
          className="admin-button secondary"
          onClick={() => {
            setAssigned(user?.id || '');
            setPage(0);
          }}
        >
          My tasks
        </button>
      </div>
      <section className="admin-panel">
        <div className="ops-fields">
          <label className="admin-field">
            Assigned to
            <select
              value={assigned}
              onChange={(e) => {
                setAssigned(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Everyone</option>
              {staff.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {s.full_name || `Admin ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            Status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as TaskStatus | '');
                setPage(0);
              }}
            >
              <option value="">All</option>
              {taskStatuses.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            Priority
            <select
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value as TaskPriority | '');
                setPage(0);
              }}
            >
              <option value="">All</option>
              {taskPriorities.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            Due on or before
            <input
              type="date"
              value={due}
              onChange={(e) => {
                setDue(e.target.value);
                setPage(0);
              }}
            />
          </label>
        </div>
        <label className="ops-check">
          <input
            type="checkbox"
            checked={overdue}
            onChange={(e) => {
              setParams(e.target.checked ? { overdue: 'true' } : {});
              setPage(0);
            }}
          />{' '}
          Overdue only
        </label>
        <Feedback message={error || staffError} error />
        {loading ? (
          <p role="status">Loading tasks…</p>
        ) : (
          !error && (
            <>
              <div className="ops-cards ops-directory">
                {items.map((t) => (
                  <article className="ops-card" key={t.id}>
                    <h2>{t.title}</h2>
                    <p>
                      {t.enquiries.customer_name} · {t.enquiries.custom_event_type || t.enquiries.event_type}
                    </p>
                    <p>
                      {label(t.enquiries.status)} event · {label(t.status)} task · {label(t.priority)}{' '}
                      priority
                    </p>
                    <p>
                      {staff.find((s) => s.id === t.assigned_to)?.full_name ||
                        (t.assigned_to ? 'Assigned admin' : 'Unassigned')}{' '}
                      · {t.due_date ? formatDate(t.due_date) : 'No deadline'}
                      {isOverdue(t) && <strong className="danger-text"> · Overdue</strong>}
                    </p>
                    <Link to={`/admin/events/${t.enquiry_id}`}>Open event checklist →</Link>
                  </article>
                ))}
              </div>
              {!items.length && (
                <p className="admin-empty">{overdue ? 'No overdue tasks.' : 'No tasks found.'}</p>
              )}
              <div className="admin-actions">
                <button
                  className="admin-button secondary"
                  disabled={!page}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {page + 1} · {count} tasks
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
