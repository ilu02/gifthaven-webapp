import type { ChangeEvent, ReactNode } from 'react';
import { BUDGETS, EVENT_STYLES, EVENT_TYPES, VENUE_TYPES } from '../../config/eventOptions';
import type { Service } from '../../types/database';
import type { EnquiryFormData } from '../../types/enquiry';
import ImageSelection from './ImageSelection';
import { minimumEventDate } from './validation';

type ServiceOption = Pick<Service, 'id' | 'name' | 'description'>;

interface Props {
  step: number;
  form: EnquiryFormData;
  files: File[];
  services: ServiceOption[];
  servicesLoading: boolean;
  servicesError: string | null;
  onFormChange: (update: Partial<EnquiryFormData>) => void;
  onFilesChange: (files: File[]) => void;
  onError: (message: string | null) => void;
  onEdit: (step: number) => void;
}

function ChoiceList({ choices, value, onChange, group }: {
  choices: readonly string[];
  value: string;
  onChange: (choice: string) => void;
  group: string;
}) {
  return <div className="event-choices">{choices.map((choice) => <label key={choice} className={`event-choice ${value === choice ? 'selected' : ''}`}>
    <input className="visually-hidden" type="radio" name={group} checked={value === choice} onChange={() => onChange(choice)} />
    <span className="event-choice-indicator" aria-hidden="true">{value === choice ? '✓' : ''}</span>
    <span>{choice}</span>
  </label>)}</div>;
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="event-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function Review({ form, files, services, onEdit }: Pick<Props, 'form' | 'files' | 'services' | 'onEdit'>) {
  const selectedServices = form.serviceIds.map((id) => services.find((service) => service.id === id)?.name ?? 'Selected service').join(', ');
  const sections = [
    { title: 'The occasion', step: 0, rows: [['Celebration', form.eventType === 'Other' ? form.customEventType : form.eventType]] },
    { title: 'Event details', step: 1, rows: [['Date', form.eventDate], ['Time', form.eventTime || 'Not specified'], ['Location', form.location], ['Venue', form.venueName || 'Not specified'], ['Setting', form.venueType || 'Not specified'], ['Guests', form.guestCount || 'Not specified']] },
    { title: 'Services', step: 2, rows: [['Requested', selectedServices]] },
    { title: 'Style', step: 3, rows: [['Look and feel', form.style === 'Other' ? form.customStyle : form.style || 'Not specified'], ['Preferred colours', form.colours || 'Not specified']] },
    { title: 'Inspiration', step: 4, rows: [['Images', files.length ? files.map((file) => file.name).join(', ') : 'None added']] },
    { title: 'Budget', step: 5, rows: [['Range', form.budget || 'Not specified']] },
    { title: 'Your details', step: 6, rows: [['Name', form.customerName], ['Phone', form.phone], ['WhatsApp', form.sameWhatsAppAsPhone ? 'Same as phone' : form.whatsapp || 'Not specified'], ['Email', form.email || 'Not specified'], ['Notes', form.notes || 'None']] },
  ];
  return <div className="event-review">
    <p className="event-help">Please check your details. Sending this request does not confirm a booking or a price.</p>
    {sections.map((section) => <section key={section.title} className="event-review-section">
      <div className="event-review-heading"><h3>{section.title}</h3><button type="button" onClick={() => onEdit(section.step)}>Edit</button></div>
      <dl>{section.rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </section>)}
  </div>;
}

export default function StepContent({ step, form, files, services, servicesLoading, servicesError, onFormChange, onFilesChange, onError, onEdit }: Props) {
  const update = (key: keyof EnquiryFormData) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onFormChange({ [key]: event.target.value });

  if (step === 0) return <>
    <ChoiceList group="event-type" choices={EVENT_TYPES} value={form.eventType} onChange={(choice) => onFormChange({ eventType: choice as EnquiryFormData['eventType'] })} />
    {form.eventType === 'Other' && <div className="event-fields event-fields-after"><Field label="Please tell us about your event"><input type="text" value={form.customEventType} onChange={update('customEventType')} maxLength={120} required /></Field></div>}
  </>;

  if (step === 1) return <div className="event-fields">
    <Field label="Event date"><input type="date" value={form.eventDate} min={minimumEventDate} onChange={update('eventDate')} required /></Field>
    <Field label="Starting time" hint="Optional"><input type="time" value={form.eventTime} onChange={update('eventTime')} /></Field>
    <Field label="Location"><input type="text" value={form.location} onChange={update('location')} placeholder="e.g. Lusaka" maxLength={180} autoComplete="address-level2" required /></Field>
    <Field label="Venue name" hint="Optional"><input type="text" value={form.venueName} onChange={update('venueName')} placeholder="If you know it" maxLength={180} /></Field>
    <div className="event-field event-field-wide"><span>Venue type</span><ChoiceList group="venue-type" choices={VENUE_TYPES} value={form.venueType} onChange={(choice) => onFormChange({ venueType: choice as EnquiryFormData['venueType'] })} /></div>
    <Field label="Number of guests" hint="Optional"><input type="number" min="1" max="10000" step="1" inputMode="numeric" value={form.guestCount} onChange={update('guestCount')} placeholder="e.g. 12" /></Field>
  </div>;

  if (step === 2) return <>
    <p className="event-help">Select everything you would like GiftHeaven to include.</p>
    {servicesLoading && <p className="event-notice" role="status">Loading services…</p>}
    {servicesError && <p className="event-error" role="alert">{servicesError}</p>}
    {!servicesLoading && !servicesError && services.length === 0 && <p className="event-notice" role="status">No services are available right now. Please contact GiftHeaven directly.</p>}
    <div className="event-choices">{services.map((service) => {
      const selected = form.serviceIds.includes(service.id);
      return <label key={service.id} className={`event-choice ${selected ? 'selected' : ''}`}>
        <input className="visually-hidden" type="checkbox" checked={selected} onChange={() => onFormChange({ serviceIds: selected ? form.serviceIds.filter((id) => id !== service.id) : [...form.serviceIds, service.id] })} />
        <span className="event-choice-indicator multi" aria-hidden="true">{selected ? '✓' : ''}</span>
        <span className="event-choice-copy"><strong>{service.name}</strong>{service.description && <small>{service.description}</small>}</span>
      </label>;
    })}</div>
  </>;

  if (step === 3) return <>
    <ChoiceList group="event-style" choices={EVENT_STYLES} value={form.style} onChange={(choice) => onFormChange({ style: choice as EnquiryFormData['style'] })} />
    <div className="event-fields event-fields-after">
      {form.style === 'Other' && <Field label="Describe your style"><input type="text" value={form.customStyle} onChange={update('customStyle')} maxLength={120} required /></Field>}
      <Field label="Preferred colours" hint="Optional"><input type="text" value={form.colours} onChange={update('colours')} placeholder="Pink, white and gold" maxLength={180} /></Field>
    </div>
  </>;

  if (step === 4) return <ImageSelection files={files} onChange={onFilesChange} onError={onError} />;

  if (step === 5) return <><p className="event-help">These ranges are temporary and help us prepare a quotation that suits you.</p><ChoiceList group="budget" choices={BUDGETS} value={form.budget} onChange={(choice) => onFormChange({ budget: choice as EnquiryFormData['budget'] })} /></>;

  if (step === 6) return <div className="event-fields">
    <Field label="Full name"><input type="text" value={form.customerName} onChange={update('customerName')} autoComplete="name" maxLength={120} required /></Field>
    <Field label="Phone number"><input type="tel" value={form.phone} onChange={update('phone')} autoComplete="tel" maxLength={32} required /></Field>
    <label className="event-same-phone"><input type="checkbox" checked={form.sameWhatsAppAsPhone} onChange={(event) => onFormChange({ sameWhatsAppAsPhone: event.target.checked })} /> Same as phone number for WhatsApp</label>
    {!form.sameWhatsAppAsPhone && <Field label="WhatsApp number" hint="Optional"><input type="tel" value={form.whatsapp} onChange={update('whatsapp')} autoComplete="tel" maxLength={32} /></Field>}
    <Field label="Email" hint="Optional"><input type="email" value={form.email} onChange={update('email')} autoComplete="email" maxLength={254} /></Field>
    <Field label="Additional notes" hint="Optional"><textarea value={form.notes} onChange={update('notes')} rows={5} maxLength={2000} placeholder="Tell us about your ideas or anything important." /></Field>
  </div>;

  return <Review form={form} files={files} services={services} onEdit={onEdit} />;
}
