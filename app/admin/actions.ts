'use server';

import { createAdminClient } from '@/utils/supabase/admin';
import { getCachedAuthUser, getCachedUserProfile } from '@/utils/supabase/auth';
import { revalidatePath } from 'next/cache';

async function requireAdmin() {
  const [user, profile] = await Promise.all([
    getCachedAuthUser(),
    getCachedUserProfile(),
  ]);

  if (!user) {
    return { error: 'Unauthorized' as const, user: null };
  }

  if (profile?.role !== 'admin') {
    return { error: 'Forbidden' as const, user: null };
  }

  return { error: null, user };
}

export async function createUser(prevState: unknown, formData: FormData) {
  const auth = await requireAdmin();
  if (auth.error) return { error: auth.error };

  const email = String(formData.get('email') || '').trim();
  const password = String(formData.get('password') || '');
  const role = formData.get('role') === 'admin' ? 'admin' : 'user';

  if (!email) {
    return { error: 'Email is required.' };
  }
  if (password.length < 6) {
    return { errorCode: 'PASSWORD_TOO_SHORT' as const };
  }

  const supabaseAdmin = createAdminClient();

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error) {
    return { error: error.message };
  }

  if (data.user && role === 'admin') {
    await supabaseAdmin
      .from('profiles')
      .upsert({ id: data.user.id, role: 'admin' }, { onConflict: 'id' });
  }

  revalidatePath('/admin/users');
  return {
    success: true,
    user: data.user
      ? {
          id: data.user.id,
          email: data.user.email || email,
          role: role as 'admin' | 'user',
          emailConfirmed: Boolean(data.user.email_confirmed_at),
          createdAt: data.user.created_at,
          lastSignInAt: data.user.last_sign_in_at || null,
        }
      : null,
  };
}

export async function deleteUser(userId: string) {
  const auth = await requireAdmin();
  if (auth.error || !auth.user) return { error: auth.error || 'Unauthorized' };

  if (auth.user.id === userId) {
    return { errorCode: 'CANNOT_DELETE_SELF' as const };
  }

  const supabaseAdmin = createAdminClient();

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/admin/users');
  return { success: true };
}

export async function updateUserPassword(userId: string, password: string) {
  const auth = await requireAdmin();
  if (auth.error) return { error: auth.error };

  if (password.length < 6) {
    return { errorCode: 'PASSWORD_TOO_SHORT' as const };
  }

  const supabaseAdmin = createAdminClient();

  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    password,
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function updateUserRole(userId: string, role: 'admin' | 'user') {
  const auth = await requireAdmin();
  if (auth.error || !auth.user) return { error: auth.error || 'Unauthorized' };

  if (auth.user.id === userId && role !== 'admin') {
    return { errorCode: 'CANNOT_DEMOTE_SELF' as const };
  }

  const supabaseAdmin = createAdminClient();

  const { error } = await supabaseAdmin
    .from('profiles')
    .upsert({ id: userId, role }, { onConflict: 'id' });

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/admin/users');
  return { success: true };
}

export async function toggleRegistration(enabled: boolean) {
  const auth = await requireAdmin();
  if (auth.error) return { error: auth.error };

  const supabaseAdmin = createAdminClient();
  const { error } = await supabaseAdmin
    .from('system_settings')
    .upsert({ key: 'registration_enabled', value: String(enabled) }, { onConflict: 'key' });

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/admin/users');
  revalidatePath('/login');
  revalidatePath('/register');
  return { success: true };
}
