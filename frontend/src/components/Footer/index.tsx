import { Link } from 'react-router-dom';
import { site } from '../../data/site';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { Wordmark } from '../Navbar';

export default function Footer() {
  const { settings } = useBusinessSettings();
  const instagram = settings.instagram_url || site.instagram;
  return <footer className="site-footer"><div className="wrap">
    <div className="footer-top">
      <div className="footer-brand"><Wordmark /><p>{settings.tagline || 'Thoughtful details. Beautiful celebrations. Memories that feel like you.'}</p></div>
      <div className="footer-column"><p className="eyebrow">Explore</p><Link to="/services">Our services</Link><Link to="/gallery">Our work</Link><Link to="/about">About GiftHeaven</Link></div>
      <div className="footer-column"><p className="eyebrow">Let’s create</p><Link to="/plan-your-event">Plan your event</Link><Link to="/contact">Get in touch</Link><a href={instagram} target="_blank" rel="noreferrer">Instagram ↗</a></div>
      <div className="footer-column"><p className="eyebrow">Find us</p><p>{settings.address || site.location}<br />Made for your special moments.</p></div>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} GiftHeaven. All rights reserved.</span><span>Made for meaningful moments.</span></div>
  </div></footer>;
}
