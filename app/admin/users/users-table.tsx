'use client';

import { useMemo, useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormattedDate } from '@/components/formatted-date';
import { useTranslations } from 'next-intl';
import {
  createUser,
  deleteUser,
  updateUserPassword,
  updateUserRole,
  toggleRegistration,
} from '../actions';
import {
  Loader2,
  Trash2,
  Key,
  UserPlus,
  Search,
  Shield,
  Users,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

export interface AdminUserRow {
  id: string;
  email: string;
  role: 'admin' | 'user';
  emailConfirmed: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

export function UsersTable({
  users,
  registrationEnabled,
  currentUserId,
}: {
  users: AdminUserRow[];
  registrationEnabled: boolean;
  currentUserId?: string;
}) {
  const t = useTranslations('auth.admin');
  const tAuth = useTranslations('auth');
  const tCommon = useTranslations('Common');
  const router = useRouter();

  const [regOverride, setRegOverride] = useState<boolean | null>(null);
  const [togglingReg, setTogglingReg] = useState(false);

  const [search, setSearch] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isPassOpen, setIsPassOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [updatingRoleIds, setUpdatingRoleIds] = useState<Set<string>>(() => new Set());
  const [deleting, setDeleting] = useState(false);

  // Add User Form State
  const [addEmail, setAddEmail] = useState('');
  const [addPass, setAddPass] = useState('');
  const [addRole, setAddRole] = useState<'user' | 'admin'>('user');

  // Change Pass Form State
  const [newPass, setNewPass] = useState('');

  const effectiveRegEnabled = regOverride ?? registrationEnabled;

  const adminCount = useMemo(
    () => users.filter((u) => u.role === 'admin').length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q)
    );
  }, [users, search]);

  const mapAdminError = (res: { error?: string; errorCode?: string }) => {
    if (res.errorCode === 'PASSWORD_TOO_SHORT') return t('passwordTooShort');
    if (res.errorCode === 'CANNOT_DELETE_SELF') return t('cannotDeleteSelf');
    if (res.errorCode === 'CANNOT_DEMOTE_SELF') return t('cannotDemoteSelf');
    return res.error || tAuth('error');
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addPass.length < 6) {
      toast.error(t('passwordTooShort'));
      return;
    }

    setSubmitting(true);
    const formData = new FormData();
    formData.append('email', addEmail.trim());
    formData.append('password', addPass);
    formData.append('role', addRole);

    const res = await createUser(null, formData);
    setSubmitting(false);
    if (res?.error || res?.errorCode) {
      toast.error(mapAdminError(res));
    } else {
      toast.success(t('userCreated'));
      setIsAddOpen(false);
      setAddEmail('');
      setAddPass('');
      setAddRole('user');
      router.refresh();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteUser(deleteTarget.id);
    setDeleting(false);
    if (res?.error || res?.errorCode) {
      toast.error(mapAdminError(res));
    } else {
      toast.success(t('userDeleted'));
      setDeleteTarget(null);
      router.refresh();
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (newPass.length < 6) {
      toast.error(t('passwordTooShort'));
      return;
    }

    setSubmitting(true);
    const res = await updateUserPassword(selectedUser.id, newPass);
    setSubmitting(false);
    if (res?.error || res?.errorCode) {
      toast.error(mapAdminError(res));
    } else {
      toast.success(t('passwordUpdated'));
      setIsPassOpen(false);
      setNewPass('');
      setSelectedUser(null);
    }
  };

  const handleRoleChange = async (user: AdminUserRow, nextRole: 'admin' | 'user') => {
    if (user.role === nextRole) return;
    setUpdatingRoleIds((prev) => new Set(prev).add(user.id));
    const res = await updateUserRole(user.id, nextRole);
    setUpdatingRoleIds((prev) => {
      const next = new Set(prev);
      next.delete(user.id);
      return next;
    });

    if (res?.error || res?.errorCode) {
      toast.error(mapAdminError(res));
    } else {
      toast.success(t('roleUpdated'));
      router.refresh();
    }
  };

  const handleToggleReg = async (checked: boolean) => {
    setRegOverride(checked);
    setTogglingReg(true);
    const res = await toggleRegistration(checked);
    setTogglingReg(false);
    if (res?.error) {
      setRegOverride(null);
      toast.error(res.error);
    } else {
      toast.success(checked ? t('registrationEnabled') : t('registrationDisabled'));
      setRegOverride(null);
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Stats & Registration Control */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('statsTotalUsers')}</p>
              <p className="text-2xl font-bold mt-1">{users.length}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{t('statsAdmins')}</p>
              <p className="text-2xl font-bold mt-1">{adminCount}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Shield className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <Label htmlFor="reg-switch" className="text-sm font-medium cursor-pointer">
                {t('toggleRegistration')}
              </Label>
              <p className="text-xs text-muted-foreground">
                {effectiveRegEnabled ? t('registrationEnabledDesc') : t('registrationDisabledDesc')}
              </p>
            </div>
            <Switch
              checked={effectiveRegEnabled}
              onCheckedChange={handleToggleReg}
              id="reg-switch"
              disabled={togglingReg}
            />
          </CardContent>
        </Card>
      </div>

      {/* Toolbar + Table */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="pl-9 h-9"
              />
            </div>
            <Button onClick={() => setIsAddOpen(true)} size="sm" className="self-start sm:self-auto">
              <UserPlus className="h-4 w-4" />
              {t('addUser')}
            </Button>
          </div>

          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>{t('email')}</TableHead>
                  <TableHead>{t('role')}</TableHead>
                  <TableHead>{t('status')}</TableHead>
                  <TableHead>{t('createdAt')}</TableHead>
                  <TableHead>{t('lastSignIn')}</TableHead>
                  <TableHead className="text-right">{t('actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      {t('noSearchMatch')}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => {
                    const isSelf = user.id === currentUserId;
                    const isUpdatingRole = updatingRoleIds.has(user.id);
                    return (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{user.email}</span>
                            {isSelf && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
                                {t('currentUserBadge')}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={user.role}
                            onValueChange={(v) => handleRoleChange(user, v as 'admin' | 'user')}
                            disabled={isSelf || isUpdatingRole}
                          >
                            <SelectTrigger className="h-8 w-[112px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">{tAuth('roles.admin')}</SelectItem>
                              <SelectItem value="user">{tAuth('roles.user')}</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {user.emailConfirmed ? (
                            <Badge variant="secondary" className="gap-1 font-normal">
                              <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              {t('confirmed')}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 font-normal text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {t('pendingConfirm')}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <FormattedDate value={user.createdAt} includeTime={false} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <FormattedDate value={user.lastSignInAt} fallback={t('neverSignedIn')} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => {
                                    setSelectedUser(user);
                                    setNewPass('');
                                    setIsPassOpen(true);
                                  }}
                                  aria-label={t('changePassword')}
                                >
                                  <Key className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>{t('changePassword')}</p>
                              </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => setDeleteTarget(user)}
                                  disabled={isSelf}
                                  aria-label={t('delete')}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>{isSelf ? t('cannotDeleteSelf') : t('delete')}</p>
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add User Dialog */}
      <Dialog open={isAddOpen} onOpenChange={(next) => !submitting && setIsAddOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('addUser')}</DialogTitle>
            <DialogDescription>{t('addUserDesc')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddUser} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="add-email">{t('email')}</Label>
              <Input
                id="add-email"
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
                required
                type="email"
                placeholder="user@example.com"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-pass">{t('password')}</Label>
              <Input
                id="add-pass"
                value={addPass}
                onChange={(e) => setAddPass(e.target.value)}
                required
                minLength={6}
                type="password"
              />
              <p className="text-xs text-muted-foreground">{t('passwordHint')}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-role">{t('role')}</Label>
              <Select value={addRole} onValueChange={(v) => setAddRole(v as 'admin' | 'user')}>
                <SelectTrigger id="add-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">{tAuth('roles.user')}</SelectItem>
                  <SelectItem value="admin">{tAuth('roles.admin')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddOpen(false)}
                disabled={submitting}
              >
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('addUser')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={isPassOpen} onOpenChange={(next) => !submitting && setIsPassOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('changePassword')}</DialogTitle>
            <DialogDescription>{selectedUser?.email}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reset-pass">{t('newPassword')}</Label>
              <Input
                id="reset-pass"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                required
                minLength={6}
                type="password"
                autoFocus
              />
              <p className="text-xs text-muted-foreground">{t('passwordHint')}</p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsPassOpen(false)}
                disabled={submitting}
              >
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('changePassword')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete User Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteDialogTitle')}
        description={t('confirmDeleteNamed', { email: deleteTarget?.email || '' })}
        confirmText={t('delete')}
        cancelText={tCommon('cancel')}
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
