'use client';

import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Eye, EyeOff, Loader2, AlertCircle, KeyRound } from 'lucide-react';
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
import { updatePassword } from './actions';
import { toast } from 'sonner';

export function ProfilePasswordForm() {
  const t = useTranslations('auth.profile');
  const [state, formAction, isPending] = useActionState(updatePassword, null);
  const [showPasswords, setShowPasswords] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const errorText = useMemo(() => {
    const stateObj = state && typeof state === 'object' ? (state as Record<string, unknown>) : null;
    const errorCode =
      stateObj && typeof stateObj.errorCode === 'string' ? stateObj.errorCode : undefined;
    if (errorCode === 'OLD_PASSWORD_REQUIRED') return t('oldPasswordRequired');
    if (errorCode === 'INVALID_OLD_PASSWORD') return t('invalidOldPassword');
    if (errorCode === 'PASSWORD_TOO_SHORT') return t('passwordTooShort');
    if (errorCode === 'PASSWORD_MISMATCH') return t('passwordMismatch');
    if (errorCode === 'PASSWORD_UNCHANGED') return t('passwordUnchanged');
    if (errorCode === 'UNAUTHORIZED') return t('unauthorized');
    return stateObj && typeof stateObj.error === 'string' ? stateObj.error : undefined;
  }, [state, t]);

  useEffect(() => {
    if (state?.success) {
      toast.success(t('passwordUpdated'));
      formRef.current?.reset();
    } else if (errorText) {
      toast.error(errorText);
    }
  }, [state, t, errorText]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-muted-foreground" />
              {t('changePassword')}
            </CardTitle>
            <CardDescription>{t('changePasswordDesc')}</CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowPasswords((v) => !v)}
            className="text-xs text-muted-foreground"
          >
            {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPasswords ? t('hidePasswords') : t('showPasswords')}
          </Button>
        </div>
      </CardHeader>

      <form ref={formRef} action={formAction}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="oldPassword">{t('oldPassword')}</Label>
            <Input
              id="oldPassword"
              name="oldPassword"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="current-password"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="password">{t('newPassword')}</Label>
              <Input
                id="password"
                name="password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{t('confirmPassword')}</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">{t('passwordHint')}</p>

          {errorText && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorText}</span>
            </div>
          )}
        </CardContent>

        <CardFooter className="pt-4">
          <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isPending ? t('saving') : t('save')}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
