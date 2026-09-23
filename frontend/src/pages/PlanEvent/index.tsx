import { Link } from 'react-router-dom';
import { portfolio, site } from '../../data/site';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import { ArrowIcon } from '../../components/Icons';

const steps = [
  { title: 'Your occasion', copy: 'Tell us what you’re celebrating, from a birthday to a lovely surprise.' },
  { title: 'Date & time', copy: 'Let us know when you’re planning your special moment.' },
  { title: 'The setting', copy: 'Share your location, venue and whether it will be indoors or outdoors.' },
  { title: 'Your guest list', copy: 'A little gathering or a bigger celebration. How many people will join you?' },
  { title: 'The beautiful details', copy: 'Choose the services, styling and preferred colours you have in mind.' },
  { title: 'Your inspiration', copy: 'Bring your vision to life with pictures and ideas you love.' },
  { title: 'Your budget', copy: 'Share a comfortable budget range, or let us help you explore the options.' },
  { title: 'Let’s connect', copy: 'Add your contact details and review your event before requesting a quotation.' },
];

export default function PlanEvent() {
  return <div className="wrap planner-shell phase-one-planner"><header className="page-heading"><p className="eyebrow">A beautiful moment starts here</p><h1>Let’s imagine<br /><em>your celebration.</em></h1><p>Every lovely detail begins with a conversation. Here’s a little look at the planning journey we’re creating for you.</p></header><div className="planning-overview"><aside className="planning-intro"><PortfolioPhoto item={portfolio[1]} /><p className="eyebrow">Something lovely is on its way</p><h2>Your vision.<br /><em>One thoughtful plan.</em></h2><p>Our online event planner is coming soon. It isn’t accepting details or quotation requests yet.</p><p>In the meantime, send us a message on Instagram and tell us what you’re dreaming of.</p><a className="button" href={site.instagram} target="_blank" rel="noreferrer">Plan with us on Instagram <ArrowIcon /></a><Link className="text-link" to="/contact">Explore contact options <ArrowIcon /></Link></aside><section className="planning-steps" aria-labelledby="planning-steps-title"><p className="eyebrow" id="planning-steps-title">A preview of your 8-step journey</p><ol>{steps.map((step, index) => <li key={step.title}><span className="planning-number">{String(index + 1).padStart(2, '0')}</span><div><h2>{step.title}</h2><p>{step.copy}</p></div></li>)}</ol><div className="planning-note"><p>Your quotation will be tailored to your event. Sharing an enquiry won’t confirm a booking.</p></div></section></div></div>;
}
