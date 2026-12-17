import { Link } from 'react-router-dom';
import { portfolio, services, site } from '../../data/site';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import ServiceCard from '../../components/ServiceCard';
import { ArrowIcon } from '../../components/Icons';
import CallToAction from '../../components/CallToAction';
import { useActiveServices } from '../../hooks/useActiveServices';
import { isSupabaseConfigured } from '../../lib/supabase';

export default function Services() {
  const { services: liveServices, loading, error } = useActiveServices(isSupabaseConfigured);
  const preview = !isSupabaseConfigured;
  return <><div className="wrap"><header className="page-heading split"><div><p className="eyebrow">Thoughtfully styled, personally yours</p><h1>A beautiful way<br />to <em>celebrate.</em></h1></div><p>Intimate or a little larger. Soft and romantic or full of colour. Let’s make room for the kind of moment you have in mind.</p></header><section className="services-feature"><PortfolioPhoto item={portfolio[2]} /><div className="services-feature-copy"><p className="eyebrow">The details make the difference</p><h2>For the moments<br />you want to <em>remember.</em></h2><p>Explore the kinds of celebrations we style below. Share your event details and we’ll prepare a quotation around your ideas.</p><Link className="text-link" to="/plan-your-event">Plan Your Event <ArrowIcon /></Link></div></section>
    {preview && <p className="collection-notice"><span className="eyebrow">Preview services</span><span>Live service availability will appear when the Supabase project is connected.</span></p>}
    {loading && <p className="service-state" role="status">Loading services…</p>}
    {error && <p className="service-state" role="alert">{error} You can still <a href={site.instagram} target="_blank" rel="noreferrer">contact us on Instagram</a>.</p>}
    {!preview && !loading && !error && liveServices.length === 0 && <p className="service-state" role="status">No services are available right now. Please contact GiftHeaven directly.</p>}
    <section className="service-details" aria-label="Our services">{preview ? services.map((service, index) => <ServiceCard key={service.name} {...service} index={index} detailed />) : liveServices.map((service, index) => <ServiceCard key={service.id} name={service.name} description={service.description} imageUrl={service.image_url} index={index} detailed />)}</section><div className="page-note"><p>Every event is personal, so quotations are prepared around your preferences.</p><Link to="/plan-your-event" className="text-link">Plan Your Event <ArrowIcon /></Link></div></div><CallToAction /></>;
}
