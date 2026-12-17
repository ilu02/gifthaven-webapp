import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog, Feedback, formatDate } from '../../components/admin/AdminUI';
import { createReview, deleteReview, getReviews, setReviewApproval } from '../../services/reviewService';
import type { Review } from '../../types/database';

export default function ManageReviews() {
  const [items, setItems] = useState<Review[]>([]);
  const [pendingDelete, setPendingDelete] = useState<Review | null>(null);
  const [name, setName] = useState('');
  const [review, setReview] = useState('');
  const [rating, setRating] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { let active = true; getReviews().then(data => { if (active) setItems(data); }).catch(() => { if (active) setError('Reviews could not be loaded.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  async function toggle(item: Review) { setBusy(true); setError(''); setMessage(''); try { const updated = await setReviewApproval(item.id, !item.approved); setItems(previous => previous.map(row => row.id === updated.id ? updated : row)); setMessage(updated.approved ? 'Review approved.' : 'Review hidden.'); } catch { setError('Unable to update review.'); } finally { setBusy(false); } }
  async function remove() { if (!pendingDelete) return; setBusy(true); setError(''); setMessage(''); try { await deleteReview(pendingDelete.id); setItems(previous => previous.filter(item => item.id !== pendingDelete.id)); setMessage('Review deleted.'); setPendingDelete(null); } catch { setError('Unable to delete review.'); setPendingDelete(null); } finally { setBusy(false); } }
  async function add(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    if (!name.trim() || !review.trim()) { setError('Enter the customer name and review.'); return; }
    setBusy(true);
    try { const saved = await createReview({ customer_name: name.trim(), review: review.trim(), rating: rating ? Number(rating) : null, approved: false }); setItems(previous => [saved, ...previous]); setName(''); setReview(''); setRating(''); setMessage('Review added for approval.'); }
    catch { setError('Unable to add review.'); }
    finally { setBusy(false); }
  }
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Client feedback</p><h1>Reviews</h1><p>Choose which customer words appear publicly.</p></div></div><Feedback message={message} /><Feedback message={error} error />
    <div className="admin-manage-grid"><section className="admin-panel"><h2>Customer reviews</h2>{loading ? <div className="admin-state" role="status">Loading reviews…</div> : items.length ? <div className="admin-review-grid">{items.map(item => <article key={item.id} className="admin-review-card"><div className="admin-review-top"><div><h2>{item.customer_name}</h2><small>{formatDate(item.created_at)}</small></div><span className={`admin-badge ${item.approved ? 'active' : 'inactive'}`}>{item.approved ? 'Approved' : 'Hidden'}</span></div><p aria-label={item.rating ? `${item.rating} out of 5 stars` : 'No rating'}>{item.rating ? '★'.repeat(item.rating) : 'No rating'}</p><blockquote>{item.review}</blockquote><div className="admin-actions"><button className="admin-button secondary" type="button" disabled={busy} onClick={() => void toggle(item)}>{item.approved ? 'Hide' : 'Approve'}</button><button className="admin-text-button danger-text" type="button" onClick={() => setPendingDelete(item)}>Delete</button></div></article>)}</div> : <p className="admin-empty">No reviews found. Add a verified customer review to begin.</p>}</section><section className="admin-panel"><h2>Add a verified review</h2><p className="admin-help">Only add client feedback you have permission to publish. New reviews stay hidden until approved.</p><form className="admin-form" onSubmit={event => void add(event)}><label>Customer name<input value={name} onChange={event => setName(event.target.value)} required /></label><label>Review<textarea rows={5} value={review} onChange={event => setReview(event.target.value)} required /></label><label>Rating<select value={rating} onChange={event => setRating(event.target.value)}><option value="">No rating</option>{[1,2,3,4,5].map(value => <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>)}</select></label><button className="admin-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Add Review'}</button></form></section></div>
    <ConfirmDialog open={Boolean(pendingDelete)} title="Delete this review?" description="This customer review will be permanently removed." confirmLabel="Delete review" busy={busy} onCancel={() => setPendingDelete(null)} onConfirm={() => void remove()} />
  </>;
}
