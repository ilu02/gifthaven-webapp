import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { requestAdminPasswordReset } from '../../services/authService';
import { Feedback } from '../../components/admin/AdminUI';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      await requestAdminPasswordReset(email.trim());
      setSent(true);
    } catch {
      setError('Unable to request a password reset. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="admin-login"><div className="admin-login-card">
    <Link className="admin-login-brand" to="/">GIFT HEAVEN <span>ADMIN STUDIO</span></Link>
    <p className="admin-kicker">Account access</p>
    <h1>Reset your password.</h1>
    <p>Enter your admin email address. If the account exists, we will send a password reset link.</p>
    {sent ? <p role="status">If an account exists for that address, check your inbox for a new link. Open the most recent email.</p> :
      <form onSubmit={event => void submit(event)} noValidate>
        <label htmlFor="reset-email">Email</label>
        <input id="reset-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
        <Feedback message={error} error />
        <button type="submit" className="admin-button" disabled={busy}>{busy ? 'Sending…' : 'Send Reset Link'}</button>
      </form>}
    <Link className="admin-back-link" to="/admin/login">← Back to sign in</Link>
  </div></main>;
}
