import { createAdminClient } from '@/utils/supabase/admin';
import { createClient } from '@/utils/supabase/server';
import { UsersTable, type AdminUserRow } from './users-table';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default async function UsersPage() {
  const [t, supabase] = await Promise.all([
    getTranslations('auth.admin'),
    createClient(),
  ]);

  const {
    data: { user: currentUser },
  } = await supabase.auth.getUser();
  if (!currentUser) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', currentUser.id)
    .single();

  if (profile?.role !== 'admin') {
    redirect('/');
  }

  const supabaseAdmin = createAdminClient();

  const [usersRes, profilesRes, settingsRes] = await Promise.all([
    supabaseAdmin.auth.admin.listUsers(),
    supabaseAdmin.from('profiles').select('id, role'),
    supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'registration_enabled')
      .single(),
  ]);

  const roleMap = new Map<string, 'admin' | 'user'>();
  for (const p of profilesRes.data || []) {
    roleMap.set(p.id, p.role === 'admin' ? 'admin' : 'user');
  }

  const rows: AdminUserRow[] = (usersRes.data.users || []).map((u) => ({
    id: u.id,
    email: u.email || '',
    role: roleMap.get(u.id) || 'user',
    emailConfirmed: Boolean(u.email_confirmed_at),
    createdAt: u.created_at,
    lastSignInAt: u.last_sign_in_at || null,
  }));

  const registrationEnabled = settingsRes.data ? settingsRes.data.value === 'true' : true;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button variant="outline" size="sm" asChild className="self-start sm:self-auto">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            {t('backToDashboard')}
          </Link>
        </Button>
      </div>

      <UsersTable
        users={rows}
        registrationEnabled={registrationEnabled}
        currentUserId={currentUser.id}
      />
    </div>
  );
}
