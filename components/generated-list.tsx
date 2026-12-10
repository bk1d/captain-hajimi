'use client';

import { useMemo, useState } from 'react';
import {
  Trash2,
  Info,
  RefreshCcw,
  ExternalLink,
  PencilLine,
  CopyPlus,
  Search,
  History,
  MoreHorizontal,
  Tag,
  Download,
  Loader2,
  Wand2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CopyButton } from '@/components/copy-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormattedDate } from '@/components/formatted-date';
import { toast } from 'sonner';
import {
  type GeneratedConfig,
  type Subscription,
  deleteGeneratedConfig,
  refreshGeneratedConfig,
  renameGeneratedConfig,
} from '@/app/actions';
import { getTargetLabel, isClashTarget } from '@/lib/subconverter';
import { useOrigin } from '@/lib/use-origin';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

interface GeneratedListProps {
  configs: GeneratedConfig[];
  subscriptions: Subscription[];
  onUpdate: () => void;
  onEditInConverter: (config: GeneratedConfig) => void;
  onCloneToConverter: (config: GeneratedConfig) => void;
  onNavigateToConvert: () => void;
  isLoading?: boolean;
}

export function GeneratedList({
  configs,
  subscriptions,
  onUpdate,
  onEditInConverter,
  onCloneToConverter,
  onNavigateToConvert,
  isLoading = false,
}: GeneratedListProps) {
  const t = useTranslations('History');
  const tCommon = useTranslations('Common');
  const origin = useOrigin();

  const [search, setSearch] = useState('');
  const [targetFilter, setTargetFilter] = useState<string>('all');
  const [refreshingIds, setRefreshingIds] = useState<Set<string>>(() => new Set());

  const [detailConfig, setDetailConfig] = useState<GeneratedConfig | null>(null);
  const [renameTarget, setRenameTarget] = useState<GeneratedConfig | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<GeneratedConfig | null>(null);
  const [deleting, setDeleting] = useState(false);

  const subByUrl = useMemo(() => {
    const map = new Map<string, Subscription>();
    for (const sub of subscriptions) {
      if (sub.url) map.set(sub.url, sub);
    }
    return map;
  }, [subscriptions]);

  const availableTargets = useMemo(() => {
    const set = new Set<string>();
    for (const c of configs) set.add(c.target);
    return Array.from(set);
  }, [configs]);

  const filteredConfigs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return configs.filter((c) => {
      if (targetFilter !== 'all' && c.target !== targetFilter) return false;
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        c.target.toLowerCase().includes(q) ||
        getTargetLabel(c.target).toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    });
  }, [configs, search, targetFilter]);

  const getPublicLink = (config: GeneratedConfig) => {
    const path = `/api/s/${config.id}?key=${config.token}`;
    return origin ? `${origin}${path}` : path;
  };

  const getClashImportUrl = (config: GeneratedConfig) => {
    const link = getPublicLink(config);
    const nameParam = config.name ? `&name=${encodeURIComponent(config.name)}` : '';
    return `clash://install-config?url=${encodeURIComponent(link)}${nameParam}`;
  };

  const handleRefresh = async (config: GeneratedConfig) => {
    if (refreshingIds.has(config.id)) return;
    setRefreshingIds((prev) => new Set(prev).add(config.id));
    try {
      await refreshGeneratedConfig(config.id);
      toast.success(t('refreshed'));
      onUpdate();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setRefreshingIds((prev) => {
        const next = new Set(prev);
        next.delete(config.id);
        return next;
      });
    }
  };

  const openRenameDialog = (config: GeneratedConfig) => {
    setRenameTarget(config);
    setRenameValue(config.name || '');
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    setRenaming(true);
    try {
      await renameGeneratedConfig(renameTarget.id, renameValue);
      toast.success(t('renamed'));
      setRenameTarget(null);
      onUpdate();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setRenaming(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteGeneratedConfig(deleteTarget.id, deleteTarget.filename);
      toast.success(t('deleted'));
      setDeleteTarget(null);
      onUpdate();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>{t('title')}</CardTitle>
            <CardDescription>{t('description')}</CardDescription>
          </div>
          {configs.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-full sm:w-56">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  className="pl-9 h-9"
                />
              </div>
              {availableTargets.length > 1 && (
                <Select value={targetFilter} onValueChange={setTargetFilter}>
                  <SelectTrigger className="h-9 w-[130px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('allTargets')}</SelectItem>
                    {availableTargets.map((tgt) => (
                      <SelectItem key={tgt} value={tgt}>
                        {getTargetLabel(tgt)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('table.name')}</TableHead>
                  <TableHead>{t('table.target')}</TableHead>
                  <TableHead>{t('table.updatedAt')}</TableHead>
                  <TableHead>{t('table.link')}</TableHead>
                  <TableHead className="w-[140px] text-right">{t('table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <Skeleton className="h-4 w-[110px]" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-[64px] rounded-full" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-[120px]" />
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2 items-center">
                        <Skeleton className="h-8 w-[200px]" />
                        <Skeleton className="h-8 w-8 rounded-md" />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Skeleton className="h-8 w-8 rounded-md" />
                        <Skeleton className="h-8 w-8 rounded-md" />
                        <Skeleton className="h-8 w-8 rounded-md" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : configs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 px-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground mb-3">
                <History className="h-5 w-5" />
              </div>
              <p className="font-medium text-sm">{t('emptyTitle')}</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">{t('table.empty')}</p>
              <Button size="sm" className="mt-4" onClick={onNavigateToConvert}>
                <Wand2 className="h-4 w-4" />
                {t('goConvert')}
              </Button>
            </div>
          ) : filteredConfigs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t('noSearchMatch')}</p>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>{t('table.name')}</TableHead>
                    <TableHead>{t('table.target')}</TableHead>
                    <TableHead>{t('table.updatedAt')}</TableHead>
                    <TableHead>{t('table.link')}</TableHead>
                    <TableHead className="w-[160px] text-right">{t('table.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredConfigs.map((config) => {
                    const isRefreshing = refreshingIds.has(config.id);
                    const publicLink = getPublicLink(config);
                    const sourceCount = config.params?.urls?.length || 0;
                    return (
                      <TableRow key={config.id}>
                        <TableCell>
                          <div className="space-y-0.5">
                            <div className="font-medium">
                              {config.name || (
                                <span className="text-muted-foreground italic">
                                  {t('untitled')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {t('sourcesCount', { count: sourceCount })}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="font-normal">
                            {getTargetLabel(config.target)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <FormattedDate value={config.created_at} />
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1.5 items-center">
                            <Input
                              readOnly
                              value={publicLink}
                              className="h-8 w-[180px] md:w-[220px] text-xs font-mono bg-muted/30"
                            />
                            <CopyButton
                              value={publicLink}
                              copiedMessage={t('copied')}
                              tooltip={t('copyLink')}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end items-center gap-0.5">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => handleRefresh(config)}
                                  disabled={isRefreshing}
                                  aria-label={t('actions.refresh')}
                                >
                                  <RefreshCcw
                                    className={cn('h-4 w-4', isRefreshing && 'animate-spin')}
                                  />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>
                                  {isRefreshing
                                    ? t('actions.refreshing')
                                    : t('actions.refresh')}
                                </p>
                              </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => setDetailConfig(config)}
                                  aria-label={t('actions.details')}
                                >
                                  <Info className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>{t('actions.details')}</p>
                              </TooltipContent>
                            </Tooltip>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={t('actions.more')}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem onClick={() => onEditInConverter(config)}>
                                  <PencilLine className="mr-2 h-4 w-4" />
                                  {t('actions.editInConverter')}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => onCloneToConverter(config)}>
                                  <CopyPlus className="mr-2 h-4 w-4" />
                                  {t('actions.cloneToConverter')}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => openRenameDialog(config)}>
                                  <Tag className="mr-2 h-4 w-4" />
                                  {t('actions.rename')}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {isClashTarget(config.target) && (
                                  <DropdownMenuItem asChild>
                                    <a href={getClashImportUrl(config)}>
                                      <Download className="mr-2 h-4 w-4" />
                                      {t('actions.importToClash')}
                                    </a>
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={() => window.open(publicLink, '_blank')}
                                >
                                  <ExternalLink className="mr-2 h-4 w-4" />
                                  {t('actions.openLink')}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => setDeleteTarget(config)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  {tCommon('delete')}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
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

      {/* Details Dialog */}
      <Dialog open={Boolean(detailConfig)} onOpenChange={(open) => !open && setDetailConfig(null)}>
        {detailConfig && (
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 flex-wrap">
                <span>{detailConfig.name || t('untitled')}</span>
                <Badge variant="secondary" className="font-normal">
                  {getTargetLabel(detailConfig.target)}
                </Badge>
              </DialogTitle>
              <DialogDescription>
                {t('details.updatedAtPrefix')}{' '}
                <FormattedDate value={detailConfig.created_at} />
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <h4 className="font-medium text-sm">{t('table.link')}</h4>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={getPublicLink(detailConfig)}
                    className="h-9 text-xs font-mono"
                  />
                  <CopyButton
                    value={getPublicLink(detailConfig)}
                    copiedMessage={t('copied')}
                    tooltip={t('copyLink')}
                    variant="outline"
                    size="icon"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => window.open(getPublicLink(detailConfig), '_blank')}
                    aria-label={t('actions.openLink')}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border p-3.5 bg-muted/20">
                <div>
                  <h4 className="font-medium mb-1 text-xs text-muted-foreground">
                    {t('details.target')}
                  </h4>
                  <p className="text-sm font-medium">{getTargetLabel(detailConfig.target)}</p>
                </div>
                <div>
                  <h4 className="font-medium mb-1 text-xs text-muted-foreground">
                    {t('details.backend')}
                  </h4>
                  <p
                    className="text-xs font-mono break-all"
                    title={detailConfig.params?.backendUrl}
                  >
                    {detailConfig.params?.backendUrl || '—'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <h4 className="font-medium mb-1 text-xs text-muted-foreground">
                    {t('details.remoteConfig')}
                  </h4>
                  <p className="text-xs font-mono break-all text-muted-foreground">
                    {detailConfig.params?.configUrl || t('details.remoteConfigDefault')}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="font-medium mb-2 text-sm">
                  {t('details.sources')} ({detailConfig.params?.urls?.length || 0})
                </h4>
                <div className="bg-muted/50 border p-3 rounded-lg space-y-2 max-h-[180px] overflow-y-auto">
                  {detailConfig.params?.urls?.map((url: string, i: number) => {
                    const matchedSub = subByUrl.get(url);
                    return (
                      <div
                        key={`${url}-${i}`}
                        className="border-b last:border-0 pb-2 last:pb-0 border-border/60 space-y-0.5"
                      >
                        {matchedSub && (
                          <div className="text-xs font-medium text-foreground">
                            {matchedSub.name}
                          </div>
                        )}
                        <div className="text-xs font-mono text-muted-foreground break-all">
                          {url}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(detailConfig.params?.advanced ||
                detailConfig.params?.include ||
                detailConfig.params?.exclude) && (
                <div>
                  <h4 className="font-medium mb-2 text-sm">{t('details.advanced')}</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {detailConfig.params?.advanced &&
                      Object.entries(detailConfig.params.advanced).map(([key, value]) => {
                        if (!value) return null;
                        return (
                          <Badge key={key} variant="secondary" className="text-xs">
                            {key}
                          </Badge>
                        );
                      })}
                    {detailConfig.params?.include && (
                      <Badge variant="outline" className="text-xs font-mono">
                        {t('details.include')}: {detailConfig.params.include}
                      </Badge>
                    )}
                    {detailConfig.params?.exclude && (
                      <Badge variant="outline" className="text-xs font-mono">
                        {t('details.exclude')}: {detailConfig.params.exclude}
                      </Badge>
                    )}
                  </div>
                </div>
              )}

              {detailConfig.params?.customParams &&
                Object.keys(detailConfig.params.customParams).length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2 text-sm">{t('details.customParams')}</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(detailConfig.params.customParams).map(([key, value]) => (
                        <Badge key={key} variant="outline" className="text-xs font-mono">
                          {key}={value}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              {isClashTarget(detailConfig.target) && (
                <Button variant="outline" size="sm" asChild>
                  <a href={getClashImportUrl(detailConfig)}>
                    <Download className="h-4 w-4" />
                    {t('actions.importToClash')}
                  </a>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const cfg = detailConfig;
                  setDetailConfig(null);
                  onCloneToConverter(cfg);
                }}
              >
                <CopyPlus className="h-4 w-4" />
                {t('actions.cloneToConverter')}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  const cfg = detailConfig;
                  setDetailConfig(null);
                  onEditInConverter(cfg);
                }}
              >
                <PencilLine className="h-4 w-4" />
                {t('actions.editInConverter')}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Rename Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => !open && !renaming && setRenameTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('renameDialogTitle')}</DialogTitle>
            <DialogDescription>{t('renameDialogDesc')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rename-input">{t('table.name')}</Label>
              <Input
                id="rename-input"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                placeholder={t('renamePlaceholder')}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameTarget(null)}
                disabled={renaming}
              >
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={renaming}>
                {renaming && <Loader2 className="h-4 w-4 animate-spin" />}
                {tCommon('save')}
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
        description={t('confirmDelete')}
        confirmText={tCommon('delete')}
        cancelText={tCommon('cancel')}
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
