import type { Session, User } from '@supabase/supabase-js';
import { getSupabase } from '../lib/supabase';

export interface AdminProfile {
  id: string;
  full_name: string | null;
  role: 'admin';
  created_at: string;
  updated_at: string;
}

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Admin sign-in is not configured.');
  return supabase;
}

export async function getCurrentSession(): Promise<Session | null> {
  const { data, error } = await client().auth.getSession();
  if (error) throw new Error('Unable to check your session.');
  return data.session;
}

export async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await client().auth.getUser();
  if (error) throw new Error('Unable to check your account.');
  return data.user;
}

export async function getCurrentProfile(userId: string): Promise<AdminProfile | null> {
  const { data, error } = await client().from('profiles')
    .select('id,full_name,role,created_at,updated_at').eq('id', userId).maybeSingle();
  if (error) throw new Error('Unable to verify administrator access.');
  return data?.role === 'admin' ? data as AdminProfile : null;
}

export async function isCurrentUserAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return Boolean(user && await getCurrentProfile(user.id));
}

export async function signInAdmin(email: string, password: string): Promise<{ session: Session; profile: AdminProfile }> {
  const { data, error } = await client().auth.signInWithPassword({ email, password });
  if (error || !data.session || !data.user) throw new Error('Unable to sign in. Please check your email and password.');
  try {
    const profile = await getCurrentProfile(data.user.id);
    if (!profile) {
      await client().auth.signOut();
      throw new Error('This account does not have administrator access.');
    }
    return { session: data.session, profile };
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'This account does not have administrator access.') {
      await client().auth.signOut();
    }
    throw error;
  }
}

export async function signOut(): Promise<void> {
  const { error } = await client().auth.signOut();
  if (error) throw new Error('Unable to sign out. Please try again.');
}

export async function requestAdminPasswordReset(email: string): Promise<void> {
  const redirectTo = `${window.location.origin}/admin/reset-password`;
  const { error } = await client().auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw new Error('Unable to request a password reset. Please try again later.');
}

export async function setAdminPassword(password: string): Promise<void> {
  const { error } = await client().auth.updateUser({ password });
  if (error) throw new Error('Unable to set your password. Please request a new link and try again.');
}
