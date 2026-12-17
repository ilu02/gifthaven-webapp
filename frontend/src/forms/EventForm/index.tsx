import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PREVIEW_SERVICES } from '../../config/eventOptions';
import { site } from '../../data/site';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { useActiveServices } from '../../hooks/useActiveServices';
import { isSupabaseConfigured } from '../../lib/supabase';
import { createEnquiry, PartialEnquiryError } from '../../services/enquiryService';
import { emptyEnquiryFormData } from '../../types/enquiry';
import type { EnquiryFormData, SubmittedEnquiry } from '../../types/enquiry';
import { trackingUrl, whatsappUrl } from '../../utils/customerCommunication';
import StepContent from './StepContent';
import { validateStep } from './validation';

const steps = [
  { label: 'Occasion', title: 'What are you celebrating?', description: 'Tell us the kind of moment you have in mind.' },
  { label: 'Details', title: 'When and where will it happen?', description: 'Share the date, place and guest count.' },
  { label: 'Services', title: 'What services do you need?', description: 'Select the parts of the setup you would like us to handle.' },
  { label: 'Style', title: 'What style are you going for?', description: 'Choose a look and tell us your preferred colours.' },
  { label: 'Inspiration', title: 'Show us your inspiration', description: 'Add any pictures that help us see your idea.' },
  { label: 'Budget', title: 'What feels comfortable?', description: 'Choose an approximate range if you have one in mind.' },
  { label: 'Contact', title: 'How can we reach you?', description: 'Add your details so we can follow up about your request.' },
  { label: 'Review', title: 'One last look', description: 'Check the details before sending your quotation request.' },
] as const;

export default function EventForm() {
  const { settings } = useBusinessSettings();
  const instagram = settings.instagram_url || site.instagram;
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<EnquiryFormData>(emptyEnquiryFormData);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState<{ enquiry: SubmittedEnquiry; failedImages: number } | null>(null);
  const [copyFeedback, setCopyFeedback] = useState('');
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { services: liveServices, loading: servicesLoading, error: servicesError } = useActiveServices(isSupabaseConfigured);
  const services = isSupabaseConfigured ? liveServices : PREVIEW_SERVICES.map((name, index) => ({ id: `preview-${index}`, name, description: null }));

  useEffect(() => { heading.current?.focus(); }, [step]);

  function updateForm(update: Partial<EnquiryFormData>) {
    setForm((current) => ({ ...current, ...update }));
    setError(null);
  }

  function moveTo(next: number) {
    setError(null);
    setStep(next);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || submitted) return;

    if (step < steps.length - 1) {
      if (step === 2 && isSupabaseConfigured && (servicesLoading || servicesError || services.length === 0)) {
        setError(servicesError || 'Services are not available yet. Please try again soon.');
        return;
      }
      const validationError = validateStep(step, form, files);
      if (validationError) { setError(validationError); return; }
      moveTo(step + 1);
      return;
    }

    for (let index = 0; index < steps.length - 1; index += 1) {
      const validationError = validateStep(index, form, files);
      if (validationError) { moveTo(index); setError(validationError); return; }
    }

    if (!isSupabaseConfigured) { setError('Online quotation requests are not connected yet. Please contact GiftHeaven on Instagram.'); return; }
    if (servicesError || servicesLoading || services.length === 0) { setError(servicesError || 'Services could not be loaded.'); return; }

    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const enquiry = await createEnquiry(form, files);
      setSubmitted({ enquiry, failedImages: 0 });
    } catch (cause) {
      if (cause instanceof PartialEnquiryError) setSubmitted({ enquiry: cause.enquiry, failedImages: cause.failedImages });
      else setError(cause instanceof Error ? cause.message : 'Your enquiry could not be submitted. Please try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (submitted) {
    const { reference, trackingToken } = submitted.enquiry;
    const link = trackingToken ? trackingUrl(trackingToken) : null;
    const whatsapp = whatsappUrl(settings.whatsapp || site.whatsappNumber, `Hello GiftHeaven, my event request has been received.${reference ? ` My reference is ${reference}.` : ''}${link ? `\n\n${link}` : ''}`);
    async function copyTrackingLink() {
      if (!link) return;
      try { await navigator.clipboard.writeText(link); setCopyFeedback('Tracking link copied.'); }
      catch { setCopyFeedback('Unable to copy. Open Track Your Request and save the link from your browser.'); }
    }
    return <section className="event-success" aria-live="polite">
      <span className="event-success-mark" aria-hidden="true">✓</span>
      <p className="eyebrow">{reference ? `Reference: ${reference}` : 'Request received'}</p>
      <h2>Your event request<br /><em>has been received.</em></h2>
      <p>GiftHeaven will review your details and get back to you with the next steps.</p>
      {submitted.failedImages > 0 && <p className="event-warning">{submitted.failedImages} inspiration {submitted.failedImages === 1 ? 'image could' : 'images could'} not be uploaded or attached. Your event details were received; please send the missing image{submitted.failedImages === 1 ? '' : 's'} when GiftHeaven contacts you.</p>}
      {link ? <><p className="tracking-save">Save Your Tracking Link</p><div className="button-row tracking-save-actions"><Link className="button" to={`/track/${trackingToken}`}>Track Your Request</Link><button className="button outline" type="button" onClick={() => void copyTrackingLink()}>Copy Tracking Link</button></div><p className="copy-feedback" role="status">{copyFeedback}</p><p className="event-privacy">Keep this link safe. Anyone with it can view your request.</p></> : <p className="event-warning">Your request was received. Online tracking is not available for this submission yet. Please contact GiftHeaven for updates; you do not need to submit again.</p>}
      <div className="button-row tracking-save-actions">
        {whatsapp ? <a className="text-link" href={whatsapp} target="_blank" rel="noreferrer">Continue on WhatsApp</a> : <a className="text-link" href={instagram} target="_blank" rel="noreferrer">Continue on Instagram</a>}
        <Link className="text-link" to="/gallery">Explore our work</Link>
      </div>
    </section>;
  }

  return <section className="event-form-card" aria-labelledby="event-form-title">
    <div className="event-form-top"><p className="eyebrow">Tell us about your event</p><span>Step {step + 1} of {steps.length}</span></div>
    <ol className="event-progress" aria-label="Event request progress">{steps.map((item, index) => <li key={item.label} className={index <= step ? 'reached' : ''} aria-current={index === step ? 'step' : undefined}><span>{index + 1}</span><small>{item.label}</small></li>)}</ol>
    <form onSubmit={handleSubmit} noValidate>
      <header className="event-form-heading"><h2 id="event-form-title" ref={heading} tabIndex={-1}>{steps[step].title}</h2><p>{steps[step].description}</p></header>
      {!isSupabaseConfigured && <p className="event-notice" role="status">The online enquiry service is being connected. You can explore the form, but requests cannot be sent yet. For now, contact us on <a href={instagram} target="_blank" rel="noreferrer">Instagram</a>.</p>}
      <div className="event-form-body"><StepContent step={step} form={form} files={files} services={services} servicesLoading={isSupabaseConfigured && servicesLoading} servicesError={isSupabaseConfigured ? servicesError : null} onFormChange={updateForm} onFilesChange={(next) => { setFiles(next); setError(null); }} onError={setError} onEdit={moveTo} /></div>
      {error && <p className="event-error" role="alert">{error}</p>}
      <div className="event-form-actions">
        {step > 0 ? <button type="button" className="event-back" disabled={busy} onClick={() => moveTo(step - 1)}>← Back</button> : <span />}
        <button className="button" type="submit" disabled={busy || (step === steps.length - 1 && (!isSupabaseConfigured || servicesLoading || Boolean(servicesError) || services.length === 0))}>{busy ? 'Sending your request…' : step === steps.length - 1 ? 'Request My Quotation' : 'Continue →'}</button>
      </div>
      <p className="event-privacy">Your details are used to respond to this event enquiry. A request does not confirm a booking.</p>
    </form>
  </section>;
}
