import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { setAdminPassword } from '../../services/authService';
import { Feedback } from '../../components/admin/AdminUI';

export default function ResetPassword() {
  const { session, loading, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const urlError = new URLSearchParams(window.location.hash.slice(1)).get('error') || new URLSearchParams(window.location.search).get('error');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (password.length < 12) { setError('Use a password of at least 12 characters.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      await setAdminPassword(password);
      await signOut();
      navigate('/admin/login', { replace: true });
    } catch {
      setError('Unable to set your password. Request a fresh link and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="admin-login"><div className="admin-login-card">
    <Link className="admin-login-brand" to="/">GIFT HEAVEN <span>ADMIN STUDIO</span></Link>
    <p className="admin-kicker">Account access</p>
    <h1>Choose a password.</h1>
    {loading && !session && !urlError ? <p role="status">Checking your link…</p> : urlError || !session ?
      <><p role="alert">This link is invalid or has expired. Request a fresh password reset link.</p><Link to="/admin/forgot-password">Request a new link</Link></> :
      <form onSubmit={event => void submit(event)}>
        <label htmlFor="new-password">New password</label>
        <input id="new-password" type="password" autoComplete="new-password" minLength={12} required value={password} onChange={event => setPassword(event.target.value)} />
        <label htmlFor="confirm-password">Confirm new password</label>
        <input id="confirm-password" type="password" autoComplete="new-password" minLength={12} required value={confirm} onChange={event => setConfirm(event.target.value)} />
        <Feedback message={error} error />
        <button type="submit" className="admin-button" disabled={busy}>{busy ? 'Saving…' : 'Save Password'}</button>
      </form>}
    <Link className="admin-back-link" to="/admin/login">← Back to sign in</Link>
  </div></main>;
}
