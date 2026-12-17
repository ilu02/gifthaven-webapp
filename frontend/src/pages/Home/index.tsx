import { Link } from 'react-router-dom';
import Hero from '../../components/Hero';
import ServiceCard from '../../components/ServiceCard';
import GalleryCard from '../../components/GalleryCard';
import ReviewCard from '../../components/ReviewCard';
import CallToAction from '../../components/CallToAction';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import { ArrowIcon, InstagramIcon } from '../../components/Icons';
import { portfolio, site } from '../../data/site';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { useActiveServices } from '../../hooks/useActiveServices';
import { isSupabaseConfigured } from '../../lib/supabase';

export default function Home() {
  const { settings } = useBusinessSettings();
  const instagram = settings.instagram_url || site.instagram;
  const { services, loading, error } = useActiveServices(isSupabaseConfigured);
  return <>
    <Hero />
    <section className="intro-section wrap" id="beautiful-details"><p className="eyebrow">Beautiful is in the details</p><div><h2>Some moments deserve<br />a little <em>extra magic.</em></h2><p>A birthday around the table. A picnic beneath the trees. A surprise that says it all. We create thoughtful setups and personal touches that make your occasion feel special.</p></div></section>
    <section className="services-preview section wrap"><div className="services-intro"><p className="eyebrow">Made for your kind of occasion</p><h2>Big feelings.<br /><em>Beautiful details.</em></h2><p>From the first place setting to the final ribbon, we help bring your celebration together in a way that feels like you.</p><Link className="text-link" to="/services">View All Services <ArrowIcon /></Link></div><div className="service-list">{!isSupabaseConfigured ? ['Birthdays & Celebrations', 'Dinners & Table Setups', 'Picnics & Outdoor Moments', 'Baby Showers & Surprises', 'Room Décor & Gifting'].map((name, index) => <ServiceCard key={name} name={name} index={index} />) : loading ? <div className="public-list-loading" role="status" aria-label="Loading services"><span>Finding the perfect details for your event…</span><i /><i /><i /></div> : error ? <p className="service-state" role="alert">Services could not be loaded. <Link to="/services">View the services page</Link>.</p> : services.length === 0 ? <p className="service-state" role="status">No services are available right now.</p> : services.slice(0, 6).map((service, index) => <ServiceCard key={service.id} name={service.name} index={index} />)}</div></section>
    <section className="portfolio-section"><div className="wrap"><div className="section-title"><div><p className="eyebrow">A glimpse of our world</p><h2>Moments we’ve <em>styled.</em></h2></div><Link className="text-link" to="/gallery">Explore our work <ArrowIcon /></Link></div><div className="portfolio-grid">{[portfolio[0], portfolio[1], portfolio[2]].map(item => <GalleryCard key={item.id} item={item} />)}</div></div></section>
    <section className="how-section"><div className="wrap"><p className="eyebrow how-heading">From your idea to your favourite memory</p><div className="steps-strip"><article className="process-step"><span className="process-number">01</span><div><h3>Share your vision</h3><p>Tell us what you’re celebrating and the beautiful details you have in mind.</p></div></article><article className="process-step"><span className="process-number">02</span><div><h3>Make it personal</h3><p>We’ll discuss the look, the little touches and a quotation made for your event.</p></div></article><article className="process-step"><span className="process-number">03</span><div><h3>Enjoy your moment</h3><p>Once the details are agreed, let the celebration and the memory-making begin.</p></div></article></div></div></section>
    <section className="reviews-section wrap"><div className="review-art"><PortfolioPhoto item={portfolio[3]} /><PortfolioPhoto item={portfolio[5]} /></div><ReviewCard /></section>
    <section className="instagram-section"><div className="wrap"><div className="instagram-title"><h2>A little inspiration, <em>every day.</em></h2><a className="text-link" href={instagram} target="_blank" rel="noreferrer"><InstagramIcon />{settings.instagram_url ? 'Instagram' : site.instagramHandle} <ArrowIcon /></a></div><div className="instagram-grid">{portfolio.slice(0, 6).map(item => <a key={item.id} href={instagram} target="_blank" rel="noreferrer" className="photo-hover" aria-label={`See ${item.category.toLowerCase()} on Instagram`}><PortfolioPhoto item={item} /></a>)}</div></div></section>
    <CallToAction />
  </>;
}
