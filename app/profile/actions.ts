'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';

export async function updatePassword(prevState: unknown, formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { errorCode: 'UNAUTHORIZED' as const };
  }

  const oldPassword = String(formData.get('oldPassword') || '');
  const password = String(formData.get('password') || '');
  const confirmPassword = String(formData.get('confirmPassword') || '');

  if (!oldPassword) {
    return { errorCode: 'OLD_PASSWORD_REQUIRED' as const };
  }

  if (password.length < 6) {
    return { errorCode: 'PASSWORD_TOO_SHORT' as const };
  }

  if (password !== confirmPassword) {
    return { errorCode: 'PASSWORD_MISMATCH' as const };
  }

  if (oldPassword === password) {
    return { errorCode: 'PASSWORD_UNCHANGED' as const };
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: oldPassword,
  });

  if (verifyError) {
    return { errorCode: 'INVALID_OLD_PASSWORD' as const };
  }

  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/profile');
  return { success: true, updatedAt: Date.now() };
}
