import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

type AccountMenuProps = { variant: 'public' | 'admin' };

function initials(name: string | null | undefined, email: string | undefined) {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (words.length) return words.slice(0, 2).map(word => word[0].toUpperCase()).join('');
  return (email?.split('@')[0].slice(0, 2) || 'GH').toUpperCase();
}

export default function AccountMenu({ variant }: AccountMenuProps) {
  const { user, profile, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLAnchorElement>(null);

  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', keydown);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', keydown); };
  }, [open]);

  if (!isAdmin || !user || !profile) return null;
  const newTab = variant === 'admin';
  async function logout() {
    setLeaving(true); setError('');
    try { await signOut(); setOpen(false); navigate(newTab ? '/admin/login' : '/', { replace: true }); }
    catch { setError('Unable to sign out. Please try again.'); }
    finally { setLeaving(false); }
  }
  return <div className={`account-menu account-menu--${variant}`} ref={root}>
    <button ref={trigger} className="account-menu-trigger" type="button" aria-label="Open account menu" aria-haspopup="menu" aria-expanded={open} aria-controls={`account-menu-${variant}`} onClick={() => { setOpen(value => !value); setError(''); }} onKeyDown={event => {
      if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); requestAnimationFrame(() => firstItem.current?.focus()); }
    }}><span className="account-menu-avatar" aria-hidden="true">{initials(profile.full_name, user.email)}</span><span className="account-menu-chevron" aria-hidden="true">⌄</span></button>
    {open && <div className="account-menu-panel" id={`account-menu-${variant}`} role="menu" aria-label="Account" onKeyDown={event => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const items = Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
      if (!items.length) return;
      event.preventDefault();
      const current = items.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
        : event.key === 'ArrowDown' ? (current + 1) % items.length : (current - 1 + items.length) % items.length;
      items[next]?.focus();
    }}>
      <div className="account-menu-identity"><strong>GiftHeaven Admin</strong><span title={user.email}>{user.email}</span></div>
      {newTab ? <a ref={firstItem} role="menuitem" href="/" target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>Open Website <span aria-hidden="true">↗</span></a>
        : <Link ref={firstItem} role="menuitem" to="/admin" onClick={() => setOpen(false)}>Open Admin Console <span aria-hidden="true">→</span></Link>}
      <Link role="menuitem" to="/admin/account" onClick={() => setOpen(false)}>{newTab ? 'Account Settings' : 'Account'}</Link>
      <button type="button" role="menuitem" onClick={() => void logout()} disabled={leaving}>{leaving ? 'Signing out…' : 'Sign Out'}</button>
      {error && <p className="account-menu-error" role="alert">{error}</p>}
    </div>}
  </div>;
}
