import { getCachedAuthUser, getCachedUserProfile } from '@/utils/supabase/auth';
import { redirect } from 'next/navigation';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, profile] = await Promise.all([
    getCachedAuthUser(),
    getCachedUserProfile(),
  ]);

  if (!user) {
    redirect('/login');
  }

  if (profile?.role !== 'admin') {
    redirect('/');
  }

  return <div className="container mx-auto py-8 px-4 max-w-6xl">{children}</div>;
}
