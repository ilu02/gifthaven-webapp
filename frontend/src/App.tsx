import { useEffect, useRef } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import WhatsAppButton from './components/WhatsAppButton';
import Home from './pages/Home';
import Services from './pages/Services';
import Gallery from './pages/Gallery';
import PlanEvent from './pages/PlanEvent';
import About from './pages/About';
import Contact from './pages/Contact';

const pageTitles: Record<string, string> = { '/': 'Beautiful moments, thoughtfully styled', '/services': 'Our Services', '/gallery': 'Our Work', '/plan-your-event': 'Plan Your Event', '/about': 'About Us', '/contact': 'Get in Touch' };

export default function App() {
  const { pathname } = useLocation();
  const firstRender = useRef(true);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    document.title = `${pageTitles[pathname] || 'Page Not Found'} | GiftHeaven`;
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!firstRender.current) main.current?.focus({ preventScroll: true });
    firstRender.current = false;
  }, [pathname]);
  return <><a href="#main" className="skip-link">Skip to content</a><Navbar /><main id="main" ref={main} tabIndex={-1}><Routes><Route path="/" element={<Home />} /><Route path="/services" element={<Services />} /><Route path="/gallery" element={<Gallery />} /><Route path="/plan-your-event" element={<PlanEvent />} /><Route path="/about" element={<About />} /><Route path="/contact" element={<Contact />} /><Route path="*" element={<div className="main-not-found"><p className="eyebrow">A little detour</p><h1>This page is<br /><em>still a daydream.</em></h1><p>Let’s take you back to something beautiful.</p><Link className="button" to="/">Back to Home</Link></div>} /></Routes></main><Footer /><WhatsAppButton /></>;
}
