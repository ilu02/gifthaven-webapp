import { Link } from 'react-router-dom';
import { portfolio, services, site } from '../../data/site';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import ServiceCard from '../../components/ServiceCard';
import { ArrowIcon } from '../../components/Icons';
import CallToAction from '../../components/CallToAction';

export default function Services() {
  return <><div className="wrap"><header className="page-heading split"><div><p className="eyebrow">Thoughtfully styled, personally yours</p><h1>A beautiful way<br />to <em>celebrate.</em></h1></div><p>Intimate or a little larger. Soft and romantic or full of colour. Let’s make room for the kind of moment you have in mind.</p></header><section className="services-feature"><PortfolioPhoto item={portfolio[2]} /><div className="services-feature-copy"><p className="eyebrow">The details make the difference</p><h2>For the moments<br />you want to <em>remember.</em></h2><p>Explore the kinds of celebrations we style below. Our full service collections are on their way. For now, we’d love to hear about your idea on Instagram.</p><a className="text-link" href={site.instagram} target="_blank" rel="noreferrer">Start a conversation <ArrowIcon /></a></div></section><section className="service-details" aria-label="Our services">{services.map((service, index) => <ServiceCard key={service.name} {...service} index={index} detailed />)}</section><div className="page-note"><p>Every event is personal, so quotations are prepared around your preferences.</p><Link to="/plan-your-event" className="text-link">See the planning journey <ArrowIcon /></Link></div></div><CallToAction /></>;
}
