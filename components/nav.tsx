'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import {
  LogOut,
  Settings as SettingsIcon,
  Shield,
  Sun,
  Moon,
  Monitor,
  Languages,
  LayoutDashboard,
  Check,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { signout } from '@/app/auth/actions';
import { useTheme, type ThemeMode } from '@/components/theme-provider';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import Image from 'next/image';

interface NavProps {
  user: {
    id: string;
    email: string | null;
  } | null;
  role: string | null;
}

export function Nav({ user, role }: NavProps) {
  const t = useTranslations('Main');
  const tAuth = useTranslations('auth');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const handleLocaleChange = (nextLocale: string) => {
    document.cookie = `NEXT_LOCALE=${encodeURIComponent(nextLocale)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    router.refresh();
  };

  const userInitial = (user?.email?.trim()[0] || 'U').toUpperCase();

  const themeOptions: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: t('theme.light'), icon: Sun },
    { value: 'dark', label: t('theme.dark'), icon: Moon },
    { value: 'system', label: t('theme.system'), icon: Monitor },
  ];

  const isAuthPage = pathname === '/login' || pathname === '/register';

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="container mx-auto h-16 px-4 max-w-6xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-3 group min-w-0">
            <div className="shrink-0 rounded-xl bg-white p-0.5 ring-1 ring-border shadow-xs transition-transform group-hover:scale-[1.03]">
              <Image
                src="/logo1.png"
                alt={t('title')}
                width={38}
                height={38}
                className="rounded-lg"
                priority
              />
            </div>
            <div className="flex flex-col leading-tight min-w-0">
              <span className="text-lg sm:text-xl font-bold tracking-tight truncate">
                {t('title')}
              </span>
              <span className="text-[11px] text-muted-foreground hidden md:block truncate">
                {t('subtitle')}
              </span>
            </div>
          </Link>

          {user && !isAuthPage && (
            <nav className="hidden md:flex items-center gap-1 border-l pl-5">
              <Link
                href="/"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  pathname === '/'
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                )}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                {t('nav.dashboard')}
              </Link>
              <Link
                href="/profile"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  pathname === '/profile'
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                )}
              >
                <SettingsIcon className="h-3.5 w-3.5" />
                {tAuth('profile.title')}
              </Link>
              {role === 'admin' && (
                <Link
                  href="/admin/users"
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    pathname.startsWith('/admin')
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                  )}
                >
                  <Shield className="h-3.5 w-3.5" />
                  {tAuth('admin.title')}
                </Link>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Theme Switcher */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                aria-label={t('theme.label')}
              >
                <Sun className="h-4 w-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
                <Moon className="absolute h-4 w-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              {themeOptions.map((opt) => {
                const Icon = opt.icon;
                return (
                  <DropdownMenuItem
                    key={opt.value}
                    onClick={() => setTheme(opt.value)}
                    className="justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      {opt.label}
                    </span>
                    {theme === opt.value && <Check className="h-3.5 w-3.5" />}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Language Switcher */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-9 gap-1.5 px-2.5"
                aria-label={t('language.label')}
              >
                <Languages className="h-4 w-4" />
                <span className="hidden sm:inline text-xs font-medium">
                  {locale === 'zh-CN' ? '中文' : 'EN'}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              <DropdownMenuItem
                onClick={() => handleLocaleChange('zh-CN')}
                className="justify-between"
              >
                <span>{t('language.zhCN')}</span>
                {locale === 'zh-CN' && <Check className="h-3.5 w-3.5" />}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleLocaleChange('en')}
                className="justify-between"
              >
                <span>{t('language.en')}</span>
                {locale === 'en' && <Check className="h-3.5 w-3.5" />}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Menu */}
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-2 pl-1.5 pr-2.5 rounded-full"
                  aria-label={tAuth('profile.title')}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold">
                    {userInitial}
                  </span>
                  <span className="hidden sm:inline max-w-[140px] truncate text-xs font-medium">
                    {user.email}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium leading-none truncate">
                        {user.email}
                      </p>
                      <Badge
                        variant={role === 'admin' ? 'default' : 'secondary'}
                        className="text-[10px] px-1.5 py-0"
                      >
                        {role === 'admin' ? tAuth('roles.admin') : tAuth('roles.user')}
                      </Badge>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/">
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    {t('nav.dashboard')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <SettingsIcon className="mr-2 h-4 w-4" />
                    {tAuth('profile.title')}
                  </Link>
                </DropdownMenuItem>
                {role === 'admin' && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin/users">
                      <Shield className="mr-2 h-4 w-4" />
                      {tAuth('admin.title')}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => signout()}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  {tAuth('signout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
}
