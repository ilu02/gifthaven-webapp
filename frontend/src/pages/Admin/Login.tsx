import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Feedback } from '../../components/admin/AdminUI';

export default function Login() {
  const { isAdmin, loading, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  if (loading) return <div className="admin-state" role="status">Checking administrator access…</div>;
  if (isAdmin) return <Navigate to="/admin" replace />;
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      const target = (location.state as { from?: string } | null)?.from;
      navigate(target?.startsWith('/admin/') && target !== '/admin/login' ? target : '/admin', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error && cause.message === 'This account does not have administrator access.' ? cause.message : 'Unable to sign in. Please check your email and password.');
    } finally { setBusy(false); }
  }
  return <main className="admin-login"><div className="admin-login-card"><a className="admin-login-brand" href="/">GIFT HEAVEN <span>ADMIN STUDIO</span></a><p className="admin-kicker">Private workspace</p><h1>Welcome back.</h1><p>Sign in to manage events, services and your portfolio.</p><form onSubmit={event => void submit(event)} noValidate><label htmlFor="admin-email">Email</label><input id="admin-email" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /><label htmlFor="admin-password">Password</label><input id="admin-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /><Feedback message={error} error /><button type="submit" className="admin-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</button></form><div className="admin-login-links"><Link className="admin-back-link" to="/admin/forgot-password">Forgot password?</Link><a className="admin-back-link" href="/">← Return to website</a></div></div></main>;
}
