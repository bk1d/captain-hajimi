'use client';

import { useActionState, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { signup } from '@/app/auth/actions';
import Link from 'next/link';
import Image from 'next/image';

interface RegisterFormProps {
  registrationEnabled: boolean;
}

export function RegisterForm({ registrationEnabled }: RegisterFormProps) {
  const t = useTranslations('auth.register');
  const [state, formAction, isPending] = useActionState(signup, null);
  const [showPassword, setShowPassword] = useState(false);

  const errorText = useMemo(() => {
    const stateObj = state && typeof state === 'object' ? (state as Record<string, unknown>) : null;
    const errorCode =
      stateObj && typeof stateObj.errorCode === 'string' ? stateObj.errorCode : undefined;
    if (errorCode === 'REGISTRATION_DISABLED') return t('disabled');
    if (errorCode === 'PASSWORD_MISMATCH') return t('passwordMismatch');
    if (errorCode === 'PASSWORD_TOO_SHORT') return t('passwordTooShort');
    return stateObj && typeof stateObj.error === 'string' ? stateObj.error : undefined;
  }, [state, t]);

  if (state?.success) {
    return (
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-muted/40 via-background to-background">
        <Card className="w-full max-w-md shadow-md text-center">
          <CardHeader className="space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <CardTitle>{t('success')}</CardTitle>
            <CardDescription>{t('checkEmail')}</CardDescription>
          </CardHeader>
          <CardFooter className="justify-center pt-2">
            <Button asChild className="w-full">
              <Link href="/login">{t('hasAccount')}</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (!registrationEnabled) {
    return (
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-muted/40 via-background to-background">
        <Card className="w-full max-w-md shadow-md text-center">
          <CardHeader className="space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Lock className="h-5 w-5" />
            </div>
            <CardTitle>{t('title')}</CardTitle>
            <CardDescription>{t('disabled')}</CardDescription>
          </CardHeader>
          <CardFooter className="justify-center pt-2">
            <Button variant="outline" asChild className="w-full">
              <Link href="/login">{t('hasAccount')}</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-muted/40 via-background to-background">
      <Card className="w-full max-w-md shadow-md">
        <CardHeader className="text-center space-y-2 pb-2">
          <div className="flex justify-center mb-1">
            <div className="rounded-2xl bg-white p-1.5 ring-1 ring-border shadow-sm">
              <Image
                src="/logo1.png"
                alt={t('title')}
                width={64}
                height={64}
                className="rounded-xl"
                priority
              />
            </div>
          </div>
          <CardTitle className="text-2xl">{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>

        <form action={formAction}>
          <CardContent className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="email">{t('email')}</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder={t('emailPlaceholder')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t('password')}</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">{t('passwordHint')}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{t('confirmPassword')}</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>

            {errorText && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorText}</span>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex flex-col gap-4 pt-4">
            <Button type="submit" className="w-full h-10" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending ? t('loading') : t('submit')}
            </Button>
            <div className="text-center text-sm text-muted-foreground">
              <Link
                href="/login"
                className="text-foreground font-medium underline-offset-4 hover:underline"
              >
                {t('hasAccount')}
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
