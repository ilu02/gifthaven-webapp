import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QuotationDownload } from '../components/QuotationPDF';
import QuotationPreview from '../components/QuotationPreview';
import { getPublicQuotation, respondToQuotation } from '../services/quotationService';
import type { PublicQuotation as PublicQuotationData } from '../types/quotation';

export default function PublicQuotation() {
  const { token = '' } = useParams();
  const [quote, setQuote] = useState<PublicQuotationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<'ACCEPT' | 'DECLINE' | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = dialogRef.current; if (!dialog) return; if (confirm && !dialog.open) dialog.showModal(); if (!confirm && dialog.open) dialog.close(); }, [confirm]);
  useEffect(() => {
    let active = true;
    getPublicQuotation(token).then(data => { if (active) setQuote(data); }).catch(() => { if (active) setError('This quotation link is invalid or no longer available.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);
  async function respond() {
    if (!confirm || busy) return;
    setBusy(true); setError('');
    try { const result = await respondToQuotation(token, confirm); setQuote(current => current ? { ...current, status: result.status } : current); setConfirm(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update quotation. Please try again.'); setConfirm(null); }
    finally { setBusy(false); }
  }
  if (loading) return <section className="public-quote-state" role="status" aria-busy="true"><p className="eyebrow">A proposal for your celebration</p><h1>Opening your quotation…</h1><div className="public-quote-skeleton" aria-hidden="true" /></section>;
  if (!quote) return <div className="public-quote-state"><h1>Quotation unavailable</h1><p role="alert">{error}</p><Link to="/">Return to GiftHeaven</Link></div>;
  const active = quote.status === 'SENT' || quote.status === 'VIEWED';
  return <div className="public-quote-page"><div className="public-quote-intro"><p className="eyebrow">A special celebration starts here</p><h1>Your GiftHeaven quotation</h1><p>Review the details below, then let us know your decision.</p></div>
    {error && <p className="public-quote-feedback error" role="alert">{error}</p>}
    {quote.status === 'ACCEPTED' && <div className="public-quote-feedback" role="status"><strong>Quotation accepted.</strong> Your event has been confirmed with GiftHeaven.</div>}
    {quote.status === 'DECLINED' && <div className="public-quote-feedback" role="status"><strong>Quotation declined.</strong> You can contact GiftHeaven if you would like to discuss changes.</div>}
    {quote.status === 'EXPIRED' && <div className="public-quote-feedback error" role="status">This quotation has expired. Please contact GiftHeaven for an updated quotation.</div>}
    {quote.status === 'CANCELLED' && <div className="public-quote-feedback error" role="status">This quotation is no longer available.</div>}
    <QuotationPreview quote={quote} />
    <div className="public-quote-actions"><QuotationDownload quote={quote} /><button className="button outline" type="button" onClick={() => window.print()}>Print quotation</button>{active && <><button className="button" type="button" disabled={busy} onClick={() => setConfirm('ACCEPT')}>Accept Quotation</button><button className="button outline" type="button" disabled={busy} onClick={() => setConfirm('DECLINE')}>Decline Quotation</button></>}</div>
    <dialog ref={dialogRef} className="public-quote-dialog" aria-labelledby="quote-confirm-title" onCancel={event => { if (busy) event.preventDefault(); else setConfirm(null); }}><h2 id="quote-confirm-title">{confirm === 'ACCEPT' ? 'Accept this quotation?' : 'Decline this quotation?'}</h2><p>{confirm === 'ACCEPT' ? 'This confirms your event with GiftHeaven. No payment is taken here.' : 'You can contact GiftHeaven if you would like to discuss changes.'}</p><div className="public-quote-actions"><button className="button outline" disabled={busy} type="button" onClick={() => setConfirm(null)}>Go back</button><button className="button" disabled={busy} type="button" onClick={() => void respond()}>{busy ? 'Updating…' : confirm === 'ACCEPT' ? 'Accept Quotation' : 'Decline Quotation'}</button></div></dialog>
  </div>;
}
