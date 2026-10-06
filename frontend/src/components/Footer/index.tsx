import { Link } from 'react-router-dom';
import { site } from '../../data/site';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { Wordmark } from '../Navbar';
import { whatsappUrl } from '../../utils/customerCommunication';

export default function Footer() {
  const { settings } = useBusinessSettings();
  const instagram = settings.instagram_url || site.instagram;
  const whatsapp = whatsappUrl(settings.whatsapp || site.whatsappNumber, 'Hello GiftHeaven, I would like to plan an event.');
  const email = settings.email || site.email;
  const phone = settings.phone || site.phone;
  return <footer className="site-footer"><div className="wrap">
    <div className="footer-top">
      <div className="footer-brand"><Wordmark /><p>{settings.tagline || 'Thoughtful details. Beautiful celebrations. Memories that feel like you.'}</p></div>
      <div className="footer-column"><p className="eyebrow">Explore</p><Link to="/">Home</Link><Link to="/services">Services</Link><Link to="/gallery">Gallery</Link><Link to="/about">About GiftHeaven</Link></div>
      <div className="footer-column"><p className="eyebrow">Let’s create</p><Link to="/plan-your-event">Plan your event</Link><Link to="/contact">Get in touch</Link>{whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer">WhatsApp ↗</a>}<a href={instagram} target="_blank" rel="noreferrer">Instagram ↗</a>{settings.tiktok_url && <a href={settings.tiktok_url} target="_blank" rel="noopener noreferrer">TikTok ↗</a>}</div>
      <div className="footer-column"><p className="eyebrow">Find us</p><p>{settings.address || site.location}</p>{phone && <a href={`tel:${phone}`}>{phone}</a>}{email && <a href={`mailto:${email}`}>{email}</a>}</div>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} GiftHeaven. All rights reserved.</span><span>Made for meaningful moments.</span></div>
  </div></footer>;
}
