import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabase } from '../lib/supabase';
import { getCurrentProfile, signInAdmin, signOut as signOutService } from '../services/authService';
import type { AdminProfile } from '../services/authService';

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  profile: AdminProfile | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  const syncSession = useCallback(async (nextSession: Session | null) => {
    const current = ++request.current;
    setSession(nextSession);
    if (!nextSession) { setProfile(null); setLoading(false); setError(null); return; }
    setLoading(true);
    try {
      const nextProfile = await getCurrentProfile(nextSession.user.id);
      if (current !== request.current) return;
      setProfile(nextProfile);
      setError(nextProfile ? null : 'This account does not have administrator access.');
    } catch {
      if (current !== request.current) return;
      setProfile(null);
      setError('Unable to verify administrator access. Please try again.');
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) { setLoading(false); return; }
    let active = true;
    // Supabase holds an auth lock while notifying subscribers. A microtask can run
    // before that lock is released and deadlock a query using the same client.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setTimeout(() => { if (active) void syncSession(nextSession); }, 0);
    });
    return () => { active = false; request.current += 1; subscription.unsubscribe(); };
  }, [syncSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await signInAdmin(email, password);
    await syncSession(result.session);
  }, [syncSession]);
  const signOut = useCallback(async () => { await signOutService(); await syncSession(null); }, [syncSession]);
  const value = useMemo<AuthContextValue>(() => ({
    user: session?.user ?? null, session, profile, isAdmin: Boolean(session && profile),
    loading, error, signIn, signOut,
  }), [session, profile, loading, error, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is missing.');
  return context;
}
