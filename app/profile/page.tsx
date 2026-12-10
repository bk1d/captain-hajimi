import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { ArrowLeft, Rss, Link2, Shield, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { FormattedDate } from '@/components/formatted-date';
import { ProfilePasswordForm } from './profile-form';

export default async function ProfilePage() {
  const [t, tAuth, supabase] = await Promise.all([
    getTranslations('auth.profile'),
    getTranslations('auth'),
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [profileRes, subsCountRes, configsCountRes] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', user.id).single(),
    supabase.from('subscriptions').select('*', { count: 'exact', head: true }),
    supabase.from('generated_configs').select('*', { count: 'exact', head: true }),
  ]);

  const role = profileRes.data?.role || 'user';
  const subsCount = subsCountRes.count ?? 0;
  const configsCount = configsCountRes.count ?? 0;
  const userInitial = (user.email?.trim()[0] || 'U').toUpperCase();

  return (
    <div className="container mx-auto py-8 px-4 max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            {t('backToDashboard')}
          </Link>
        </Button>
      </div>

      {/* Account Overview Card */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-lg font-semibold">
                {userInitial}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold truncate">{user.email}</p>
                  <Badge variant={role === 'admin' ? 'default' : 'secondary'} className="gap-1">
                    {role === 'admin' && <Shield className="h-3 w-3" />}
                    {role === 'admin' ? tAuth('roles.admin') : tAuth('roles.user')}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {t('joinedAt')} <FormattedDate value={user.created_at} includeTime={false} />
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="rounded-lg border bg-muted/30 px-3.5 py-2 text-center min-w-[84px]">
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                  <Rss className="h-3 w-3" />
                  {t('statsSubscriptions')}
                </div>
                <div className="text-lg font-bold mt-0.5">{subsCount}</div>
              </div>
              <div className="rounded-lg border bg-muted/30 px-3.5 py-2 text-center min-w-[84px]">
                <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                  <Link2 className="h-3 w-3" />
                  {t('statsConfigs')}
                </div>
                <div className="text-lg font-bold mt-0.5">{configsCount}</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <ProfilePasswordForm />
    </div>
  );
}
