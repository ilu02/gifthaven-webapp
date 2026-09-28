import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import AccountMenu from '../AccountMenu';
import { ArrowIcon, MenuIcon } from '../Icons';

export function Wordmark() {
  return <Link to="/" className="wordmark" aria-label="GiftHeaven home"><span className="wordmark-name">GIFT HEAVEN</span><span className="wordmark-sub">EVENTS · DÉCOR · GIFTING</span></Link>;
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) { setOpen(false); toggle.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  return <header className="site-header"><div className="header-inner">
    <Wordmark />
    <button ref={toggle} className="menu-toggle icon-button" aria-expanded={open} aria-controls="main-nav" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(!open)}><MenuIcon open={open} /></button>
    <nav className={`nav ${open ? 'open' : ''}`} id="main-nav" aria-label="Main navigation">
      <NavLink to="/" end>Home</NavLink><NavLink to="/services">Services</NavLink><NavLink to="/gallery">Our Work</NavLink><NavLink to="/about">About</NavLink><NavLink to="/contact">Contact</NavLink>
      <NavLink className="button small" to="/plan-your-event">Plan Your Event <ArrowIcon /></NavLink>
    </nav>
    <AccountMenu variant="public" />
  </div></header>;
}
