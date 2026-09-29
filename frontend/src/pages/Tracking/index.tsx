import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { site } from '../../data/site';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { getCustomerTracking, TrackingUnavailableError } from '../../services/customerTrackingService';
import type { CustomerTrackingData, CustomerVisibleUpdate } from '../../types/customerTracking';
import { trackingUrl, updateTypeLabel, whatsappUrl } from '../../utils/customerCommunication';

function date(value: string): string {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime()) ? 'To be confirmed' : new Intl.DateTimeFormat('en-ZM', { day: 'numeric', month: 'long', year: 'numeric' }).format(parsed);
}
function ContactActions({ reference }: { reference?: string }) {
  const { settings } = useBusinessSettings();
  const phone = settings.phone || site.phone;
  const email = settings.email || site.email;
  const whatsapp = whatsappUrl(settings.whatsapp || site.whatsappNumber, `Hello GiftHeaven, I would like help with my event request${reference ? ` ${reference}` : ''}.`);
  return <div className="tracking-contact-actions">{whatsapp && <a className="button" href={whatsapp} target="_blank" rel="noreferrer">Reply on WhatsApp ↗</a>}{phone && <a className="text-link" href={`tel:${phone}`}>Call GiftHeaven</a>}{email && <a className="text-link" href={`mailto:${email}`}>Email GiftHeaven</a>}{!whatsapp && !phone && !email && <a className="button" href={settings.instagram_url || site.instagram} target="_blank" rel="noreferrer">Contact on Instagram ↗</a>}</div>;
}
function Update({ update, latest = false }: { update: CustomerVisibleUpdate; latest?: boolean }) {
  return <article className={latest ? 'tracking-latest' : 'tracking-history-item'}><div className="tracking-update-heading"><h3>{updateTypeLabel(update.type)}</h3><time dateTime={update.createdAt}>{date(update.createdAt)}</time></div><p className="tracking-message">{update.message}</p></article>;
}
export default function Tracking() {
  const { token = '' } = useParams();
  const [data, setData] = useState<CustomerTrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [copied, setCopied] = useState('');
  const [attempt, setAttempt] = useState(0);
  const refresh = useRef<(() => void) | null>(null);
  useEffect(() => {
    const metas = ['robots', 'referrer'].map(name => {
      const existing = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
      const meta = existing ?? document.createElement('meta');
      const previous = meta.content;
      meta.name = name; meta.content = name === 'robots' ? 'noindex, nofollow' : 'no-referrer';
      if (!existing) document.head.appendChild(meta);
      return { meta, existing: Boolean(existing), previous };
    });
    return () => { metas.forEach(({ meta, existing, previous }) => existing ? meta.content = previous : meta.remove()); };
  }, []);
  useEffect(() => {
    let active = true;
    let pending = false;
    setLoading(true); setData(null); setError(''); setInvalid(false); setCopied('');
    async function load() {
      if (pending || !active) return;
      pending = true;
      try {
        const result = await getCustomerTracking(token);
        if (active) { setData(result); setError(''); setInvalid(false); }
      } catch (cause) {
        if (active) {
          const isInvalid = cause instanceof TrackingUnavailableError && cause.invalid;
          setInvalid(isInvalid); setError(isInvalid ? 'This tracking link is invalid or no longer active.' : 'Unable to refresh your request. Please try again.');
          // Rotation invalidates access immediately, including already displayed data.
          if (isInvalid) setData(null);
        }
      } finally { pending = false; if (active) setLoading(false); }
    }
    const visibleRefresh = () => { if (document.visibilityState === 'visible') void load(); };
    refresh.current = visibleRefresh;
    void load();
    const interval = window.setInterval(visibleRefresh, 30000);
    window.addEventListener('focus', visibleRefresh); document.addEventListener('visibilitychange', visibleRefresh);
    return () => { active = false; refresh.current = null; clearInterval(interval); window.removeEventListener('focus', visibleRefresh); document.removeEventListener('visibilitychange', visibleRefresh); };
  }, [token, attempt]);
  async function copyLink() {
    try { await navigator.clipboard.writeText(trackingUrl(token)); setCopied('Tracking link copied.'); }
    catch { setCopied('Unable to copy. You can save the link from your browser address bar.'); }
  }
  if (loading) return <section className="tracking-page wrap tracking-loading" aria-busy="true" aria-label="Loading event request"><p className="eyebrow">Your celebration, in the making</p><h1>Your Event<br /><em>Request</em></h1><p role="status">Loading your request, updates and next steps…</p><div className="tracking-skeleton" aria-hidden="true" /><div className="tracking-skeleton short" aria-hidden="true" /></section>;
  if (!data) return <section className="tracking-page wrap tracking-unavailable"><p className="eyebrow">GiftHeaven · Event requests</p><h1>{invalid ? <>We couldn’t find<br /><em>this event request.</em></> : <>Your request is<br /><em>unavailable just now.</em></>}</h1><p role="alert">{invalid ? error : 'Unable to load your request. Please try again in a moment.'}</p>{!invalid && <button className="button outline" onClick={() => setAttempt(value => value + 1)}>Try again</button>}<h2>Contact GiftHeaven</h2><ContactActions /></section>;
  const latest = data.updates[0];
  return <section className="tracking-page wrap">
    <header className="tracking-heading"><div><p className="eyebrow">Your celebration, in the making</p><h1>Your Event<br /><em>Request</em></h1><p className="tracking-intro">A little space for every next step. Follow your request and find the latest news from GiftHeaven.</p></div><div className="tracking-reference"><span className="eyebrow">Your reference</span><strong>{data.reference}</strong><button className="text-link" onClick={() => void copyLink()}>Copy Tracking Link <span aria-hidden="true">↗</span></button><p className="tracking-copy-feedback" role="status">{copied}</p><small>Keep this link safe. Anyone with it can view your request.</small></div></header>
    {error && <div className="tracking-refresh-error" role="alert">{error} <button className="text-link" onClick={() => refresh.current?.()}>Refresh</button></div>}
    <div className="tracking-layout"><div className="tracking-main"><section className={`tracking-status ${data.status.code === 'CANCELLED' ? 'is-cancelled' : ''}`} aria-labelledby="tracking-status-title"><p className="eyebrow">Where we are</p><h2 id="tracking-status-title">{data.status.label}</h2><p>{data.status.description}</p><ol className="tracking-timeline" aria-label="Request progress">{data.timeline.map((item, index) => <li key={item.key} className={item.state} aria-current={item.state === 'current' ? 'step' : undefined}><span aria-hidden="true">{item.state === 'complete' ? '✓' : String(index + 1).padStart(2, '0')}</span><div>{item.label}<small>{item.state === 'current' ? 'Current stage' : item.state === 'complete' ? 'Complete' : 'Next step'}</small></div></li>)}</ol></section>
    <section className="tracking-updates" aria-labelledby="latest-update-title"><div className="tracking-section-heading"><p className="eyebrow">From the GiftHeaven team</p><h2 id="latest-update-title">Latest Update</h2></div>{latest ? <Update update={latest} latest /> : <div className="tracking-empty"><p>We’ll share your next update here.</p><span>Your request has been received. You can contact us at any time.</span></div>}</section>
    {data.updates.length > 1 && <section className="tracking-history" aria-labelledby="update-history-title"><h2 id="update-history-title">Update History</h2>{data.updates.slice(1).map(update => <Update key={update.id} update={update} />)}</section>}
    <p className="tracking-refresh-note">This page checks for new updates every 30 seconds while open.</p></div>
    <aside className="tracking-aside">{data.quotation && <section className="tracking-event" aria-labelledby="tracking-quotation-title"><p className="eyebrow">Your quotation</p><h2 id="tracking-quotation-title">{data.quotation.label}</h2><p>{data.quotation.number}</p><Link className="button" to={data.quotation.path}>View Quotation</Link></section>}<section className="tracking-event" aria-labelledby="event-details-title"><p className="eyebrow">The occasion</p><h2 id="event-details-title">{data.eventType}</h2><dl><div><dt>Date</dt><dd>{date(data.eventDate)}</dd></div>{data.eventTime && <div><dt>Time</dt><dd>{data.eventTime.slice(0, 5)}</dd></div>}<div><dt>Location</dt><dd>{data.location}</dd></div>{data.guestCount !== null && <div><dt>Guests</dt><dd>{data.guestCount}</dd></div>}</dl></section><section className="tracking-contact"><p className="eyebrow">Let’s keep in touch</p><h2>Contact<br /><em>GiftHeaven</em></h2><p>A question, a new idea or a little detail to add? We’re here to help.</p><ContactActions reference={data.reference} /></section></aside></div>
  </section>;
}
