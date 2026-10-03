import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AccountMenu from '../AccountMenu';

const links = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/enquiries', label: 'Enquiries' },
  { to: '/admin/quotations', label: 'Quotations' },
  { to: '/admin/events', label: 'Events' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/tasks', label: 'Tasks' },
  { to: '/admin/suppliers', label: 'Suppliers' },
  { to: '/admin/services', label: 'Services' },
  { to: '/admin/gallery', label: 'Gallery' },
  { to: '/admin/reviews', label: 'Reviews' },
  { to: '/admin/settings', label: 'Settings' },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  async function logout() {
    setLeaving(true); setLogoutError('');
    try { await signOut(); navigate('/admin/login', { replace: true }); }
    catch { setLogoutError('Unable to sign out. Please try again.'); }
    finally { setLeaving(false); }
  }
  return <div className="admin-shell">
    <a href="#admin-content" className="skip-link">Skip to admin content</a>
    <aside className={`admin-sidebar${open ? ' is-open' : ''}`}>
      <div className="admin-brand"><span>GIFT HEAVEN</span><small>ADMIN STUDIO</small></div>
      <nav aria-label="Admin navigation" onClick={() => setOpen(false)}>
        {links.map(link => <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}>{link.label}</NavLink>)}
      </nav>
      <div className="admin-sidebar-foot"><p>{profile?.full_name || 'GiftHeaven Admin'}</p><button type="button" onClick={() => void logout()} disabled={leaving}>{leaving ? 'Signing out…' : 'Log out'}</button>{logoutError && <span role="alert">{logoutError}</span>}</div>
    </aside>
    <div className="admin-main-area">
      <header className="admin-header"><button type="button" className="admin-menu-toggle" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen(value => !value)}>☰</button><span>GiftHeaven management</span><div className="admin-header-actions"><a href="/" target="_blank" rel="noopener noreferrer">Open Website <span aria-hidden="true">↗</span></a><AccountMenu variant="admin" /></div></header>
      {open && <button className="admin-nav-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <main id="admin-content" className="admin-content" tabIndex={-1}><Outlet /></main>
    </div>
  </div>;
}
