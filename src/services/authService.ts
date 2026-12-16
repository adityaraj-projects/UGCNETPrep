import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase/client';

export interface SignUpPayload {
  fullName: string;
  email: string;
  password: string;
  targetCycle: string;
  paper2Subject: string;
}

export async function signInWithEmail(email: string, password: string) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function signUpStudent(payload: SignUpPayload) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      data: {
        // Role is NEVER passed or trusted from client; database trigger enforces 'student'
        full_name: payload.fullName.trim(),
        target_cycle: payload.targetCycle,
        paper2_subject: payload.paper2Subject.trim(),
      },
    },
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function requestPasswordReset(email: string, redirectTo: string) {
  const client = requireSupabase();
  const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo,
  });
  if (error) throw new Error(error.message);
}

export async function updateAccountPassword(newPassword: string) {
  const client = requireSupabase();
  const { data, error } = await client.auth.updateUser({
    password: newPassword,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function signOutSession() {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);
  return data.session;
}

export function subscribeToAuthChanges(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
) {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(callback);
  return () => subscription.unsubscribe();
}
