import { portfolio } from '../../data/site';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import EventForm from '../../forms/EventForm';
import '../../styles/event-form.css';

export default function PlanEvent() {
  return <div className="wrap event-page">
    <div className="event-layout">
      <aside className="event-intro">
        <p className="eyebrow">Every celebration starts with an idea</p>
        <h1>Let’s create<br /><em>your moment.</em></h1>
        <p>Tell us what you’re imagining, from the setting and guest list to the little details. We’ll review your request and prepare a quotation tailored to you.</p>
        <PortfolioPhoto item={portfolio[1]} className="event-intro-photo" />
        <p className="event-intro-caption">Beautiful moments, thoughtfully styled.</p>
      </aside>
      <EventForm />
    </div>
  </div>;
}
