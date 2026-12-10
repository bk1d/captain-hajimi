'use client';

import { ReactNode, useState } from 'react';
import { Plus, Trash2, Pencil, ExternalLink, Loader2, Server, FileCog } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import { CopyButton } from '@/components/copy-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import {
  addBackendUrl,
  updateBackendUrl,
  deleteBackendUrl,
  addRemoteConfig,
  updateRemoteConfig,
  deleteRemoteConfig,
  type BackendUrl,
  type RemoteConfig,
} from '@/app/actions';
import { isValidHttpUrl } from '@/lib/subconverter';

interface SettingsProps {
  backends: BackendUrl[];
  remoteConfigs: RemoteConfig[];
  onBackendsUpdate: () => void;
  onRemoteConfigsUpdate: () => void;
  loadingBackends?: boolean;
  loadingRemoteConfigs?: boolean;
}

export function Settings({
  backends,
  remoteConfigs,
  onBackendsUpdate,
  onRemoteConfigsUpdate,
  loadingBackends = false,
  loadingRemoteConfigs = false,
}: SettingsProps) {
  const t = useTranslations('Settings');

  return (
    <div className="grid gap-6">
      <ResourceManager
        title={t('backend.title')}
        icon={<Server className="h-4 w-4 text-muted-foreground" />}
        description={
          <>
            {t('backend.description')}{' '}
            <a
              href="https://github.com/tindy2013/subconverter/blob/master/README-docker.md"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline-offset-4 hover:underline inline-flex items-center gap-1"
            >
              {t('backend.docLink')}
              <ExternalLink className="h-3 w-3" />
            </a>
          </>
        }
        items={backends}
        onAdd={addBackendUrl}
        onEdit={updateBackendUrl}
        onDelete={deleteBackendUrl}
        onUpdate={onBackendsUpdate}
        placeholderName={t('backend.placeholderName')}
        placeholderUrl={t('backend.placeholderUrl')}
        isLoading={loadingBackends}
      />

      <ResourceManager
        title={t('remoteConfig.title')}
        icon={<FileCog className="h-4 w-4 text-muted-foreground" />}
        description={
          <>
            {t('remoteConfig.description')}{' '}
            <a
              href="https://github.com/ACL4SSR/ACL4SSR/tree/master/Clash/config"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline-offset-4 hover:underline inline-flex items-center gap-1"
            >
              {t('remoteConfig.docLink')}
              <ExternalLink className="h-3 w-3" />
            </a>
          </>
        }
        items={remoteConfigs}
        onAdd={addRemoteConfig}
        onEdit={updateRemoteConfig}
        onDelete={deleteRemoteConfig}
        onUpdate={onRemoteConfigsUpdate}
        placeholderName={t('remoteConfig.placeholderName')}
        placeholderUrl={t('remoteConfig.placeholderUrl')}
        isLoading={loadingRemoteConfigs}
      />
    </div>
  );
}

interface ResourceItem {
  id: string;
  name: string;
  url: string;
}

interface ResourceManagerProps {
  title: string;
  icon: ReactNode;
  description: ReactNode;
  items: ResourceItem[];
  onAdd: (name: string, url: string) => Promise<unknown>;
  onEdit: (id: string, name: string, url: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  onUpdate: () => void;
  placeholderName: string;
  placeholderUrl: string;
  isLoading?: boolean;
}

function ResourceManager({
  title,
  icon,
  description,
  items,
  onAdd,
  onEdit,
  onDelete,
  onUpdate,
  placeholderName,
  placeholderUrl,
  isLoading = false,
}: ResourceManagerProps) {
  const t = useTranslations('Settings');
  const tCommon = useTranslations('Common');

  const [isOpen, setIsOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ResourceItem | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ResourceItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openAdd = () => {
    setEditingItem(null);
    setName('');
    setUrl('');
    setFormError(null);
    setIsOpen(true);
  };

  const openEdit = (item: ResourceItem) => {
    setEditingItem(item);
    setName(item.name);
    setUrl(item.url);
    setFormError(null);
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedUrl = url.trim();

    if (!trimmedName) {
      setFormError(t('validation.nameRequired'));
      return;
    }
    if (!trimmedUrl) {
      setFormError(t('validation.urlRequired'));
      return;
    }
    if (!isValidHttpUrl(trimmedUrl)) {
      setFormError(t('validation.urlInvalid'));
      return;
    }

    setSaving(true);
    try {
      if (editingItem) {
        await onEdit(editingItem.id, trimmedName, trimmedUrl);
        toast.success(t('toast.updated'));
      } else {
        await onAdd(trimmedName, trimmedUrl);
        toast.success(t('toast.added'));
      }
      setIsOpen(false);
      setEditingItem(null);
      setName('');
      setUrl('');
      onUpdate();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id);
      toast.success(t('toast.deleted'));
      setDeleteTarget(null);
      onUpdate();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              {icon}
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Button size="sm" onClick={openAdd} className="self-start sm:self-auto">
            <Plus className="h-4 w-4" />
            {t('add')}
          </Button>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('table.name')}</TableHead>
                  <TableHead>{t('table.url')}</TableHead>
                  <TableHead className="w-[100px] text-right">{t('table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 2 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <Skeleton className="h-4 w-[140px]" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-[240px]" />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Skeleton className="h-8 w-8 rounded-md" />
                        <Skeleton className="h-8 w-8 rounded-md" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-8 px-4 text-center">
              <p className="text-sm text-muted-foreground">{t('table.empty')}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={openAdd}>
                <Plus className="h-4 w-4" />
                {t('add')}
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>{t('table.name')}</TableHead>
                    <TableHead>{t('table.url')}</TableHead>
                    <TableHead className="w-[110px] text-right">{t('table.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 max-w-[380px]">
                          <span
                            className="truncate text-xs font-mono text-muted-foreground"
                            title={item.url}
                          >
                            {item.url}
                          </span>
                          <CopyButton
                            value={item.url}
                            copiedMessage={tCommon('copied')}
                            tooltip={tCommon('copy')}
                            className="h-7 w-7 shrink-0"
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => openEdit(item)}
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
                                onClick={() => setDeleteTarget(item)}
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
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isOpen} onOpenChange={(next) => !saving && setIsOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingItem ? t('editItem') : t('addNewItem')}</DialogTitle>
            <DialogDescription>{title}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="resource-name">{t('nameLabel')}</Label>
              <Input
                id="resource-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={placeholderName}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="resource-url">{t('urlLabel')}</Label>
              <Input
                id="resource-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={placeholderUrl}
                className="font-mono text-xs"
              />
            </div>
            {formError && (
              <p className="text-sm text-destructive font-medium">{formError}</p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('deleteDialogTitle')}
        description={t('confirmDeleteNamed', { name: deleteTarget?.name || '' })}
        confirmText={tCommon('delete')}
        cancelText={tCommon('cancel')}
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
