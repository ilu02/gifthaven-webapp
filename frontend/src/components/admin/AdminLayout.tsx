import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AccountMenu from '../AccountMenu';

const groups = [
  { label: 'Overview', links: [{ to: '/admin', label: 'Dashboard', end: true }] },
  { label: 'Business', links: [{ to: '/admin/enquiries', label: 'Enquiries' }, { to: '/admin/quotations', label: 'Quotations' }, { to: '/admin/events', label: 'Events' }, { to: '/admin/customers', label: 'Customers' }] },
  { label: 'Operations', links: [{ to: '/admin/tasks', label: 'Tasks' }, { to: '/admin/suppliers', label: 'Suppliers' }] },
  { label: 'Content', links: [{ to: '/admin/services', label: 'Services' }, { to: '/admin/gallery', label: 'Gallery' }, { to: '/admin/reviews', label: 'Reviews' }] },
  { label: 'System', links: [{ to: '/admin/settings', label: 'Settings', end: true }, { to: '/admin/settings/integrations', label: 'Integrations' }] },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const sidebar = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigationPendingFocus = useRef(false);
  function closeNavigation(destination: 'toggle' | 'content') {
    setOpen(false);
    if (destination === 'toggle') menuButton.current?.focus();
    else {
      navigationPendingFocus.current = true;
      requestAnimationFrame(() => {
        if (navigationPendingFocus.current) {
          navigationPendingFocus.current = false;
          document.getElementById('admin-content')?.focus();
        }
      });
    }
  }
  useEffect(() => {
    setOpen(false);
    if (navigationPendingFocus.current) {
      navigationPendingFocus.current = false;
      requestAnimationFrame(() => document.getElementById('admin-content')?.focus());
    }
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeNavigation('toggle');
      if (event.key === 'Tab' && window.matchMedia('(max-width: 760px)').matches) {
        const focusable = [...(sidebar.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') || [])];
        const first = focusable[0];
        const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first && last) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last && first) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    sidebar.current?.querySelector<HTMLElement>('a')?.focus();
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);
  const currentPage = [...groups.flatMap(group => group.links)].reverse().find(link => location.pathname === link.to || (link.to !== '/admin' && !('end' in link && link.end) && location.pathname.startsWith(`${link.to}/`)))?.label || 'Dashboard';
  async function logout() {
    setLeaving(true); setLogoutError('');
    try { await signOut(); navigate('/admin/login', { replace: true }); }
    catch { setLogoutError('Unable to sign out. Please try again.'); }
    finally { setLeaving(false); }
  }
  return <div className="admin-shell">
    <a href="#admin-content" className="skip-link">Skip to admin content</a>
    <aside ref={sidebar} id="admin-navigation" className={`admin-sidebar${open ? ' is-open' : ''}`}>
      <div className="admin-brand"><span>GIFT HEAVEN</span><small>ADMIN STUDIO</small></div>
      <nav aria-label="Admin navigation" onClick={() => { if (open) closeNavigation('content'); }}>
        {groups.map(group => <div className="admin-nav-group" key={group.label}><p className="admin-nav-group-label">{group.label}</p>{group.links.map(link => <NavLink key={link.to} to={link.to} end={'end' in link ? link.end : undefined} className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}>{link.label}</NavLink>)}</div>)}
      </nav>
      <div className="admin-sidebar-foot"><p>{profile?.full_name || 'GiftHeaven Admin'}</p><button type="button" onClick={() => void logout()} disabled={leaving}>{leaving ? 'Signing out…' : 'Log out'}</button>{logoutError && <span role="alert">{logoutError}</span>}</div>
    </aside>
    <div className="admin-main-area">
      <header className="admin-header"><button ref={menuButton} type="button" className="admin-menu-toggle" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-controls="admin-navigation" aria-expanded={open} onClick={() => setOpen(value => !value)}>☰</button><span className="admin-header-title">{currentPage}</span><div className="admin-header-actions"><a href="/" target="_blank" rel="noopener noreferrer">Open Website <span aria-hidden="true">↗</span></a><AccountMenu variant="admin" /></div></header>
      {open && <button type="button" className="admin-nav-backdrop" aria-label="Close navigation" onClick={() => closeNavigation('toggle')} />}
      <main id="admin-content" className="admin-content" tabIndex={-1}><Outlet /></main>
    </div>
  </div>;
}
