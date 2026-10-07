import { Link } from 'react-router-dom';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { portfolio, site } from '../../data/site';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import { ArrowIcon, InstagramIcon } from '../../components/Icons';

export default function Contact() {
  const { settings } = useBusinessSettings();
  const whatsappNumber = (settings.whatsapp || site.whatsappNumber).replace(/\D/g, '');
  const instagram = settings.instagram_url || site.instagram;
  const email = settings.email || site.email;
  const address = settings.address || site.location;
  return <div className="wrap"><header className="page-heading"><p className="eyebrow">We’d love to hear your ideas</p><h1>Let’s make<br /><em>something lovely.</em></h1><p>A special occasion, a little surprise or an idea you’re still imagining. Start a conversation with GiftHeaven.</p></header><div className="contact-layout"><section className="contact-info" aria-label="Contact details"><div className="contact-entry"><p className="eyebrow">Find us</p><h2>{address}</h2><p>Tell us your event location when you get in touch.</p></div><div className="contact-entry"><p className="eyebrow">Say hello on Instagram</p><h2>{settings.instagram_url ? 'Instagram' : site.instagramHandle}</h2><p>Explore our latest setups and send us a direct message.</p><a className="button" href={instagram} target="_blank" rel="noreferrer"><InstagramIcon />Message GiftHeaven <ArrowIcon /></a></div>{settings.tiktok_url && <div className="contact-entry"><p className="eyebrow">TikTok</p><h2>See our latest moments</h2><a className="text-link" href={settings.tiktok_url} target="_blank" rel="noopener noreferrer">Visit GiftHeaven on TikTok <ArrowIcon /></a></div>}<div className="contact-entry"><p className="eyebrow">WhatsApp</p>{whatsappNumber ? <><h2>Let’s chat</h2><a className="text-link" href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">Continue on WhatsApp <ArrowIcon /></a></> : <p>Our WhatsApp contact will be added soon. For now, reach us through Instagram.</p>}</div>{email && <div className="contact-entry"><p className="eyebrow">Email</p><a href={`mailto:${email}`}>{email}</a></div>}<div className="contact-plan"><h2>Dreaming of an event?</h2><p>Tell us about the occasion and the details you have in mind. We’ll use your request to prepare a tailored quotation.</p><Link className="text-link" to="/plan-your-event">Plan Your Event <ArrowIcon /></Link></div></section><PortfolioPhoto item={portfolio[0]} className="contact-picture" /></div></div>;
}
