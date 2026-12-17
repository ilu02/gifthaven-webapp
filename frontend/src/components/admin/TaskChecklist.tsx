import { useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog, Feedback, formatDate } from './AdminUI';
import { deleteTask, saveTask } from '../../services/taskService';
import { taskStatuses, taskPriorities, label, isOverdue } from '../../types/operations';
import type { EventTask, StaffProfile, TaskStatus, TaskPriority } from '../../types/operations';

export default function TaskChecklist({
  enquiryId,
  tasks,
  staff,
  onChange,
}: {
  enquiryId: string;
  tasks: EventTask[];
  staff: StaffProfile[];
  onChange: () => Promise<void>;
}) {
  const [filter, setFilter] = useState('ALL');
  const [limit, setLimit] = useState(30);
  const [editing, setEditing] = useState<EventTask | null>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  async function run(action: () => Promise<void>, done: () => void) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      done();
      await onChange();
      setMessage('Checklist updated.');
    } catch {
      setError('Unable to update checklist. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await run(
      () =>
        saveTask(
          {
            enquiry_id: enquiryId,
            title: String(f.get('title')).trim(),
            description: String(f.get('description') || '').trim() || null,
            status: String(f.get('status')) as TaskStatus,
            priority: String(f.get('priority')) as TaskPriority,
            assigned_to: String(f.get('assigned_to') || '') || null,
            due_date: String(f.get('due_date') || '') || null,
            sort_order: editing?.sort_order ?? tasks.length,
          },
          editing?.id,
        ),
      () => {
        setShow(false);
        setEditing(null);
      },
    );
  }
  const filtered = tasks.filter(
    (t) => filter === 'ALL' || (filter === 'OVERDUE' ? isOverdue(t) : t.status === filter),
  );
  return (
    <section className="admin-panel">
      <div className="admin-panel-heading">
        <h2>Preparation checklist</h2>
        <button
          className="admin-button secondary"
          onClick={() => {
            setEditing(null);
            setShow(true);
          }}
        >
          Add task
        </button>
      </div>
      <p>
        {tasks.filter((t) => t.status === 'DONE').length} of {tasks.length} tasks completed
      </p>
      <Feedback message={error} error />
      <Feedback message={message} />
      <div className="admin-filter-tabs" role="group" aria-label="Task status filter">
        {['ALL', ...taskStatuses, 'OVERDUE'].map((s) => (
          <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>
            {label(s)}
          </button>
        ))}
      </div>
      {show && (
        <form className="ops-form" onSubmit={(e) => void submit(e)} key={editing?.id || 'new'}>
          <h3>{editing ? 'Edit task' : 'New task'}</h3>
          <label className="admin-field">
            Task title
            <input name="title" required maxLength={180} defaultValue={editing?.title} />
          </label>
          <label className="admin-field">
            Description
            <textarea name="description" maxLength={4000} defaultValue={editing?.description || ''} />
          </label>
          <div className="ops-fields">
            <label className="admin-field">
              Status
              <select name="status" defaultValue={editing?.status || 'TODO'}>
                {taskStatuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              Priority
              <select name="priority" defaultValue={editing?.priority || 'NORMAL'}>
                {taskPriorities.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              Assigned to
              <select name="assigned_to" defaultValue={editing?.assigned_to || ''}>
                <option value="">Unassigned</option>
                {staff.map((p, i) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name || `Admin ${i + 1}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              Due date
              <input name="due_date" type="date" defaultValue={editing?.due_date || ''} />
            </label>
          </div>
          <div className="admin-actions">
            <button className="admin-button" disabled={busy}>
              Save task
            </button>
            <button type="button" className="admin-button secondary" onClick={() => setShow(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="ops-cards">
        {filtered.slice(0, limit).map((t) => (
          <article className="ops-card" key={t.id}>
            <h3>{t.title}</h3>
            {t.description && <p>{t.description}</p>}
            <p>
              <strong>{label(t.status)}</strong> · {label(t.priority)} priority{' '}
              {isOverdue(t) && <strong className="danger-text"> · Overdue</strong>}
            </p>
            <p>
              {staff.find((p) => p.id === t.assigned_to)?.full_name ||
                (t.assigned_to ? 'Assigned admin' : 'Unassigned')}{' '}
              · {t.due_date ? `Due ${formatDate(t.due_date)}` : 'No deadline'}
            </p>
            <div className="admin-actions">
              <button
                className="admin-button secondary"
                disabled={busy}
                onClick={() =>
                  void run(
                    () => saveTask({ ...t, status: t.status === 'DONE' ? 'TODO' : 'DONE' }, t.id),
                    () => {},
                  )
                }
              >
                {t.status === 'DONE' ? 'Reopen task' : 'Complete task'}
              </button>
              <button
                className="admin-text-button"
                onClick={() => {
                  setEditing(t);
                  setShow(true);
                }}
              >
                Edit
              </button>
              <button className="admin-text-button danger-text" onClick={() => setDeleting(t.id)}>
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
      {filtered.length > limit && (
        <button className="admin-button secondary" onClick={() => setLimit((n) => n + 30)}>
          Show more tasks
        </button>
      )}
      {!filtered.length && (
        <p className="admin-empty">{filter === 'OVERDUE' ? 'No overdue tasks.' : 'No tasks found.'}</p>
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete task?"
        description="This task will be removed from the checklist."
        confirmLabel="Delete task"
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          void run(
            () => deleteTask(deleting!),
            () => setDeleting(null),
          )
        }
      />
    </section>
  );
}
