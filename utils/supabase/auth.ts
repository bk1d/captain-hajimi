import { cache } from 'react';
import { createClient } from '@/utils/supabase/server';

export interface AuthUserSummary {
  id: string;
  email: string | null;
}

export interface UserProfileSummary {
  role: 'admin' | 'user';
  created_at: string | null;
}

export const getCachedSupabase = cache(async () => {
  return createClient();
});

/**
 * Verifies the user's JWT claims once per server request.
 * Uses local JWKS cryptographic verification (~0ms, 0 network calls) on asymmetric
 * Supabase signing keys, and automatically falls back to GoTrue verification on HS256.
 */
export const getCachedAuthUser = cache(async (): Promise<AuthUserSummary | null> => {
  const supabase = await getCachedSupabase();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) {
    return null;
  }

  return {
    id: String(data.claims.sub),
    email: typeof data.claims.email === 'string' ? data.claims.email : null,
  };
});

/**
 * Loads the current user's profile (role + created_at) at most once per server request,
 * shared across RootLayout, AdminLayout, and page components.
 */
export const getCachedUserProfile = cache(async (): Promise<UserProfileSummary | null> => {
  const user = await getCachedAuthUser();
  if (!user) return null;

  const supabase = await getCachedSupabase();
  const { data } = await supabase
    .from('profiles')
    .select('role, created_at')
    .eq('id', user.id)
    .single();

  if (!data) {
    return { role: 'user', created_at: null };
  }

  return {
    role: data.role === 'admin' ? 'admin' : 'user',
    created_at: data.created_at ?? null,
  };
});
