'use client';

import { memo, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  Search,
  Rss,
  Link2,
  FileCode2,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CopyButton } from '@/components/copy-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from 'sonner';
import {
  addSubscription,
  updateSubscription,
  toggleSubscriptionEnabled,
  deleteSubscription,
  type Subscription,
} from '@/app/actions';
import { isValidHttpUrl } from '@/lib/subconverter';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

interface SubscriptionListProps {
  subscriptions: Subscription[];
  onSubscriptionsChange: Dispatch<SetStateAction<Subscription[]>>;
  externalAddOpen?: boolean;
  onExternalAddOpenChange?: (open: boolean) => void;
}

export const SubscriptionList = memo(function SubscriptionList({
  subscriptions,
  onSubscriptionsChange,
  externalAddOpen = false,
  onExternalAddOpenChange,
}: SubscriptionListProps) {
  const t = useTranslations('Subscriptions');
  const tCommon = useTranslations('Common');

  const [internalOpen, setInternalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<'url' | 'content'>('url');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Subscription | null>(null);

  const dialogOpen = internalOpen || externalAddOpen;

  const setDialogOpen = (open: boolean) => {
    setInternalOpen(open);
    onExternalAddOpenChange?.(open);
    if (!open) {
      setEditingSub(null);
      setName('');
      setUrl('');
      setContent('');
      setType('url');
      setFormError(null);
    }
  };

  const openAddDialog = () => {
    setEditingSub(null);
    setName('');
    setUrl('');
    setContent('');
    setType('url');
    setFormError(null);
    setInternalOpen(true);
  };

  const openEditDialog = (sub: Subscription) => {
    setEditingSub(sub);
    setName(sub.name);
    const isContent = Boolean(sub.content);
    setType(isContent ? 'content' : 'url');
    setUrl(isContent ? '' : sub.url || '');
    setContent(sub.content || '');
    setFormError(null);
    setInternalOpen(true);
  };

  const filteredSubscriptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subscriptions;
    return subscriptions.filter(
      (sub) =>
        sub.name.toLowerCase().includes(q) ||
        (sub.url || '').toLowerCase().includes(q)
    );
  }, [subscriptions, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    const trimmedContent = content.trim();

    if (!trimmedName) {
      setFormError(t('validation.nameRequired'));
      return;
    }

    if (type === 'url') {
      if (!trimmedUrl) {
        setFormError(t('validation.urlRequired'));
        return;
      }
      if (!isValidHttpUrl(trimmedUrl)) {
        setFormError(t('validation.urlInvalid'));
        return;
      }
    } else if (!trimmedContent) {
      setFormError(t('validation.contentRequired'));
      return;
    }

    setSaving(true);
    try {
      if (editingSub) {
        const updated = await updateSubscription(editingSub.id, {
          name: trimmedName,
          type,
          url: type === 'url' ? trimmedUrl : undefined,
          content: type === 'content' ? trimmedContent : undefined,
        });
        onSubscriptionsChange((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        toast.success(t('toast.updated'));
      } else {
        const created = await addSubscription(
          trimmedName,
          type === 'url' ? trimmedUrl : '',
          type === 'content' ? trimmedContent : undefined
        );
        onSubscriptionsChange((prev) => [created, ...prev]);
        toast.success(t('toast.added'));
      }
      setDialogOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  // Instant optimistic toggle with rollback on failure
  const handleToggleEnabled = async (sub: Subscription, enabled: boolean) => {
    const previousEnabled = sub.enabled;
    onSubscriptionsChange((prev) =>
      prev.map((item) => (item.id === sub.id ? { ...item, enabled } : item))
    );

    try {
      await toggleSubscriptionEnabled(sub.id, enabled);
      toast.success(enabled ? t('toast.enabled') : t('toast.disabled'));
    } catch (err: unknown) {
      onSubscriptionsChange((prev) =>
        prev.map((item) => (item.id === sub.id ? { ...item, enabled: previousEnabled } : item))
      );
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  // Instant optimistic delete with rollback on failure
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const prevSnapshot = subscriptions;

    setDeleteTarget(null);
    onSubscriptionsChange((prev) => prev.filter((item) => item.id !== target.id));

    try {
      await deleteSubscription(target.id);
      toast.success(t('toast.deleted'));
    } catch (err: unknown) {
      onSubscriptionsChange(prevSnapshot);
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle>{t('title')}</CardTitle>
            <CardDescription>{t('description')}</CardDescription>
          </div>
          <Button size="sm" onClick={openAddDialog} className="self-start sm:self-auto">
            <Plus className="h-4 w-4" />
            {t('addSource')}
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {subscriptions.length > 0 && (
            <div className="relative max-w-sm">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="pl-9 h-9"
              />
            </div>
          )}

          {subscriptions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 px-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground mb-3">
                <Rss className="h-5 w-5" />
              </div>
              <p className="font-medium text-sm">{t('emptyTitle')}</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">{t('table.empty')}</p>
              <Button size="sm" className="mt-4" onClick={openAddDialog}>
                <Plus className="h-4 w-4" />
                {t('addSource')}
              </Button>
            </div>
          ) : filteredSubscriptions.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              {t('noSearchMatch')}
            </p>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-[64px]">{t('table.status')}</TableHead>
                    <TableHead>{t('table.name')}</TableHead>
                    <TableHead>{t('table.url')}</TableHead>
                    <TableHead className="w-[120px] text-right">{t('table.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubscriptions.map((sub) => {
                    const isRaw = Boolean(sub.content);
                    const isEnabled = sub.enabled !== false;
                    return (
                      <TableRow key={sub.id} className={cn(!isEnabled && 'opacity-60')}>
                        <TableCell>
                          <Switch
                            checked={isEnabled}
                            onCheckedChange={(checked) => handleToggleEnabled(sub, checked)}
                            aria-label={t('toggleStatus')}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{sub.name}</span>
                            <Badge
                              variant={isRaw ? 'secondary' : 'outline'}
                              className="text-[10px] px-1.5 py-0 h-4 gap-0.5"
                            >
                              {isRaw ? (
                                <>
                                  <FileCode2 className="h-2.5 w-2.5" />
                                  {t('typeRaw')}
                                </>
                              ) : (
                                <>
                                  <Link2 className="h-2.5 w-2.5" />
                                  URL
                                </>
                              )}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 max-w-[360px]">
                            <span
                              className="truncate text-xs font-mono text-muted-foreground"
                              title={sub.url || ''}
                            >
                              {sub.url || t('contentNodeFallback')}
                            </span>
                            {sub.url && (
                              <CopyButton
                                value={sub.url}
                                copiedMessage={tCommon('copied')}
                                tooltip={t('copyUrl')}
                                className="h-7 w-7 shrink-0"
                              />
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => openEditDialog(sub)}
                                  aria-label={t('edit')}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>{t('edit')}</p>
                              </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => setDeleteTarget(sub)}
                                  aria-label={tCommon('delete')}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>{tCommon('delete')}</p>
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Subscription Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingSub ? t('editDialogTitle') : t('addDialogTitle')}
            </DialogTitle>
            <DialogDescription>
              {editingSub ? t('editDialogDesc') : t('addDialogDesc')}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="sub-name">{t('nameLabel')}</Label>
              <Input
                id="sub-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('namePlaceholder')}
                autoFocus
              />
            </div>

            <Tabs
              value={type}
              onValueChange={(v) => {
                setType(v as 'url' | 'content');
                setFormError(null);
              }}
              className="min-w-0"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="url" className="gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  {t('urlLabel')}
                </TabsTrigger>
                <TabsTrigger value="content" className="gap-1.5">
                  <FileCode2 className="h-3.5 w-3.5" />
                  {t('contentTabLabel')}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="url" className="space-y-2 pt-2 min-w-0">
                <Label htmlFor="sub-url">{t('urlLabel')}</Label>
                <Input
                  id="sub-url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com/subscribe?token=..."
                  className="font-mono text-xs"
                />
              </TabsContent>

              <TabsContent value="content" className="space-y-2 pt-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="sub-content">{t('contentLabel')}</Label>
                  {content.length > 0 && (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {content.length >= 1024
                          ? `${(content.length / 1024).toFixed(1)} KB`
                          : `${content.length} chars`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setContent('')}
                        className="text-[11px] text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                      >
                        {tCommon('clear')}
                      </button>
                    </div>
                  )}
                </div>
                <Textarea
                  id="sub-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={t('contentDesc')}
                  spellCheck={false}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  className="field-sizing-fixed h-[180px] min-h-[140px] max-h-[40vh] w-full min-w-0 resize-y overflow-y-auto overflow-x-hidden break-all whitespace-pre-wrap font-mono text-xs leading-relaxed"
                />
                {editingSub?.content && (
                  <p className="text-xs text-muted-foreground">{t('editRawKeepUrlHint')}</p>
                )}
              </TabsContent>
            </Tabs>

            {formError && (
              <p className="text-sm text-destructive font-medium">{formError}</p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? t('saving') : t('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteDialogTitle')}
        description={t('confirmDeleteNamed', { name: deleteTarget?.name || '' })}
        confirmText={tCommon('delete')}
        cancelText={tCommon('cancel')}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
});
