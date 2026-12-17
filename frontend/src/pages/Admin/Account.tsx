import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function date(value: string | undefined) {
  if (!value) return 'Unavailable';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 'Unavailable' : new Intl.DateTimeFormat('en-ZM', { dateStyle: 'long' }).format(parsed);
}

export default function Account() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');
  async function logout() {
    setLeaving(true); setError('');
    try { await signOut(); navigate('/admin/login', { replace: true }); }
    catch { setError('Unable to sign out. Please try again.'); }
    finally { setLeaving(false); }
  }
  return <div className="admin-account-page">
    <div className="admin-page-heading"><div><p className="admin-kicker">Your profile</p><h1>Account settings</h1><p>View the account connected to your GiftHeaven admin access.</p></div></div>
    <section className="admin-account-card" aria-labelledby="admin-account-heading">
      <div className="admin-account-card-heading"><h2 id="admin-account-heading">Account details</h2><p>Your access is managed by GiftHeaven.</p></div>
      <dl>
        <div><dt>Full Name</dt><dd>{profile?.full_name?.trim() || 'Not provided'}</dd></div>
        <div><dt>Email</dt><dd>{user?.email || 'Unavailable'}</dd></div>
        <div><dt>Role</dt><dd>Admin</dd></div>
        <div><dt>Account Created</dt><dd>{date(user?.created_at ?? profile?.created_at)}</dd></div>
      </dl>
      <div className="admin-account-actions"><button type="button" className="admin-account-signout" onClick={() => void logout()} disabled={leaving}>{leaving ? 'Signing out…' : 'Sign Out'}</button>{error && <p role="alert">{error}</p>}</div>
    </section>
  </div>;
}
