'use client';

import { memo, useMemo, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  ChevronsUpDown,
  Info,
  Plus,
  Trash2,
  Search,
  Rss,
  Link2,
  FileCode2,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  SlidersHorizontal,
  X,
  PencilLine,
  Download,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CopyButton } from '@/components/copy-button';
import { toast } from 'sonner';
import {
  generateAndSaveConfig,
  updateAndRefreshGeneratedConfig,
  type Subscription,
  type GeneratedConfig,
  type BackendUrl,
  type RemoteConfig,
} from '@/app/actions';
import {
  DEFAULT_BACKEND_URL,
  DEFAULT_REMOTE_CONFIG_URL,
  TARGET_OPTIONS,
  getTargetLabel,
  isClashTarget,
  isValidHttpUrl,
} from '@/lib/subconverter';
import { useOrigin } from '@/lib/use-origin';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import type { MainTab } from './main-view';

export interface ConverterDraft {
  config: GeneratedConfig;
  mode: 'edit' | 'clone';
}

interface ConverterProps {
  subscriptions: Subscription[];
  backends: BackendUrl[];
  remoteConfigs: RemoteConfig[];
  initialDraft: ConverterDraft | null;
  onClearDraft: () => void;
  onConfigGenerated: (config: GeneratedConfig) => void;
  onNavigateTab: (tab: MainTab) => void;
  onRequestAddSubscription: () => void;
}

interface CustomParamItem {
  id: string;
  key: string;
  value: string;
}

const CUSTOM_SELECT_VALUE = '__custom__';

interface OptionSwitchProps {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  tooltip: string;
}

function OptionSwitch({ id, label, checked, onCheckedChange, tooltip }: OptionSwitchProps) {
  return (
    <div className="flex items-center justify-between gap-2 border p-3 rounded-lg bg-background/60 hover:bg-accent/40 transition-colors">
      <div className="flex items-center gap-1.5 min-w-0">
        <Label htmlFor={id} className="cursor-pointer font-medium text-sm truncate">
          {label}
        </Label>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
              aria-label={tooltip}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p className="max-w-xs">{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

interface LabelWithTooltipProps {
  htmlFor: string;
  label: string;
  tooltip: string;
}

function LabelWithTooltip({ htmlFor, label, tooltip }: LabelWithTooltipProps) {
  return (
    <div className="flex items-center gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label={tooltip}
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-xs">{tooltip}</p>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

function buildInitialSelection(
  draft: ConverterDraft | null,
  subscriptions: Subscription[]
): { matchedIds: string[]; unmatchedUrls: string[] } {
  if (!draft?.config.params?.urls) {
    return { matchedIds: [], unmatchedUrls: [] };
  }
  const urlToSubId = new Map<string, string>();
  for (const sub of subscriptions) {
    if (sub.url) urlToSubId.set(sub.url, sub.id);
  }
  const matchedIds: string[] = [];
  const unmatchedUrls: string[] = [];
  for (const url of draft.config.params.urls) {
    const id = urlToSubId.get(url);
    if (id) {
      if (!matchedIds.includes(id)) matchedIds.push(id);
    } else if (url) {
      unmatchedUrls.push(url);
    }
  }
  return { matchedIds, unmatchedUrls };
}

function buildInitialCustomParams(draft: ConverterDraft | null): CustomParamItem[] {
  const custom = draft?.config.params?.customParams;
  if (!custom) return [];
  return Object.entries(custom).map(([key, value], idx) => ({
    id: `param-init-${idx}-${key}`,
    key,
    value,
  }));
}

export const Converter = memo(function Converter({
  subscriptions,
  backends,
  remoteConfigs,
  initialDraft,
  onClearDraft,
  onConfigGenerated,
  onNavigateTab,
  onRequestAddSubscription,
}: ConverterProps) {
  const t = useTranslations('Converter');
  const origin = useOrigin();

  const initialSelection = useMemo(
    () => buildInitialSelection(initialDraft, subscriptions),
    // Only evaluated on mount / session remount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const editingConfig = initialDraft?.mode === 'edit' ? initialDraft.config : null;

  const [selectedSubs, setSelectedSubs] = useState<string[]>(initialSelection.matchedIds);
  const [extraUrls, setExtraUrls] = useState<string[]>(initialSelection.unmatchedUrls);
  const [subSearch, setSubSearch] = useState('');

  const [backendUrl, setBackendUrl] = useState(
    initialDraft?.config.params?.backendUrl || backends[0]?.url || DEFAULT_BACKEND_URL
  );
  const [target, setTarget] = useState(initialDraft?.config.target || 'clash');
  const [configUrl, setConfigUrl] = useState(
    initialDraft?.config.params?.configUrl || remoteConfigs[0]?.url || DEFAULT_REMOTE_CONFIG_URL
  );
  const [useCustomConfig, setUseCustomConfig] = useState(
    initialDraft ? Boolean(initialDraft.config.params?.configUrl) : true
  );
  const [exclude, setExclude] = useState(initialDraft?.config.params?.exclude || '');
  const [include, setInclude] = useState(initialDraft?.config.params?.include || '');
  const [filename, setFilename] = useState(() => {
    if (!initialDraft) return '';
    if (initialDraft.mode === 'edit') return initialDraft.config.name || '';
    return initialDraft.config.name ? `${initialDraft.config.name} (Copy)` : '';
  });

  // Advanced Options
  const hasInitialAdvancedFilters = Boolean(
    initialDraft?.config.params?.include ||
      initialDraft?.config.params?.exclude ||
      (initialDraft?.config.params?.customParams &&
        Object.keys(initialDraft.config.params.customParams).length > 0)
  );
  const [advancedOpen, setAdvancedOpen] = useState(hasInitialAdvancedFilters);
  const [emoji, setEmoji] = useState(initialDraft?.config.params?.advanced?.emoji ?? true);
  const [udp, setUdp] = useState(initialDraft?.config.params?.advanced?.udp ?? false);
  const [tfo, setTfo] = useState(initialDraft?.config.params?.advanced?.tfo ?? false);
  const [scv, setScv] = useState(initialDraft?.config.params?.advanced?.scv ?? true);
  const [expand, setExpand] = useState(initialDraft?.config.params?.advanced?.expand ?? true);
  const [customParams, setCustomParams] = useState<CustomParamItem[]>(() =>
    buildInitialCustomParams(initialDraft)
  );
  const [nextParamId, setNextParamId] = useState(1);

  const [loading, setLoading] = useState(false);
  const [lastConfig, setLastConfig] = useState<GeneratedConfig | null>(null);

  const subById = useMemo(() => {
    const map = new Map<string, Subscription>();
    for (const s of subscriptions) map.set(s.id, s);
    return map;
  }, [subscriptions]);

  // Reconcile selectedSubs against live subscriptions so deleted items are never submitted
  const validSelectedSubs = useMemo(
    () => selectedSubs.filter((id) => subById.has(id)),
    [selectedSubs, subById]
  );

  const enabledSubscriptions = useMemo(
    () => subscriptions.filter((s) => s.enabled !== false),
    [subscriptions]
  );

  const filteredSubscriptions = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    if (!q) return subscriptions;
    return subscriptions.filter(
      (s) => s.name.toLowerCase().includes(q) || (s.url || '').toLowerCase().includes(q)
    );
  }, [subscriptions, subSearch]);

  const totalSelectedCount = validSelectedSubs.length + extraUrls.length;
  const allEnabledSelected =
    enabledSubscriptions.length > 0 &&
    enabledSubscriptions.every((s) => validSelectedSubs.includes(s.id));

  const backendPresets = useMemo(() => {
    const list: { label: string; url: string }[] = [];
    const seen = new Set<string>();
    for (const b of backends) {
      if (b.enabled === false) continue;
      if (!seen.has(b.url)) {
        seen.add(b.url);
        list.push({ label: b.name, url: b.url });
      }
    }
    if (!seen.has(DEFAULT_BACKEND_URL)) {
      list.push({
        label: `${t('backendDefaultPrefix')} (${DEFAULT_BACKEND_URL})`,
        url: DEFAULT_BACKEND_URL,
      });
    }
    return list;
  }, [backends, t]);

  const remoteConfigPresets = useMemo(() => {
    const list: { label: string; url: string }[] = [];
    const seen = new Set<string>();
    for (const c of remoteConfigs) {
      if (c.enabled === false) continue;
      if (!seen.has(c.url)) {
        seen.add(c.url);
        list.push({ label: c.name, url: c.url });
      }
    }
    if (!seen.has(DEFAULT_REMOTE_CONFIG_URL)) {
      list.push({
        label: t('remoteConfigDefaultLabel'),
        url: DEFAULT_REMOTE_CONFIG_URL,
      });
    }
    return list;
  }, [remoteConfigs, t]);

  const backendSelectValue = backendPresets.some((b) => b.url === backendUrl)
    ? backendUrl
    : CUSTOM_SELECT_VALUE;

  const remoteConfigSelectValue = remoteConfigPresets.some((c) => c.url === configUrl)
    ? configUrl
    : CUSTOM_SELECT_VALUE;

  const activeAdvancedTags = useMemo(() => {
    const tags: string[] = [];
    if (emoji) tags.push(t('advanced.emoji.label'));
    if (udp) tags.push('UDP');
    if (tfo) tags.push('TFO');
    if (scv) tags.push(t('advanced.scv.label'));
    if (expand) tags.push(t('advanced.expand.label'));
    if (include.trim()) tags.push(t('includeShort'));
    if (exclude.trim()) tags.push(t('excludeShort'));
    const validCustomCount = customParams.filter((p) => p.key.trim() && p.value.trim()).length;
    if (validCustomCount > 0) tags.push(`+${validCustomCount}`);
    return tags;
  }, [emoji, udp, tfo, scv, expand, include, exclude, customParams, t]);

  const handleToggleSub = (id: string) => {
    setSelectedSubs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (allEnabledSelected) {
      setSelectedSubs([]);
    } else {
      setSelectedSubs(enabledSubscriptions.map((s) => s.id));
    }
  };

  const handleAddCustomParam = () => {
    setCustomParams((prev) => [...prev, { id: `param-${nextParamId}`, key: '', value: '' }]);
    setNextParamId((n) => n + 1);
  };

  const handleRemoveCustomParam = (id: string) => {
    setCustomParams((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCustomParamChange = (id: string, field: 'key' | 'value', value: string) => {
    setCustomParams((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleGenerate = async () => {
    if (totalSelectedCount === 0) {
      toast.error(t('toast.selectAtLeastOne'));
      return;
    }

    if (!isValidHttpUrl(backendUrl)) {
      toast.error(t('toast.invalidBackendUrl'));
      return;
    }

    if (useCustomConfig && !isValidHttpUrl(configUrl)) {
      toast.error(t('toast.invalidRemoteConfigUrl'));
      return;
    }

    setLoading(true);
    try {
      const selectedUrls = [
        ...validSelectedSubs
          .map((id) => subById.get(id)?.url)
          .filter((url): url is string => Boolean(url)),
        ...extraUrls,
      ];

      if (selectedUrls.length === 0) {
        toast.error(t('toast.selectAtLeastOne'));
        return;
      }

      const customParamsObj: Record<string, string> = {};
      customParams.forEach((p) => {
        if (p.key.trim() && p.value.trim()) {
          customParamsObj[p.key.trim()] = p.value.trim();
        }
      });

      const payload = {
        backendUrl: backendUrl.trim(),
        target,
        urls: selectedUrls,
        configUrl: useCustomConfig ? configUrl.trim() : undefined,
        exclude: exclude.trim() || undefined,
        include: include.trim() || undefined,
        filename: filename.trim() || undefined,
        advanced: {
          emoji,
          udp,
          tfo,
          scv,
          expand,
        },
        customParams: Object.keys(customParamsObj).length > 0 ? customParamsObj : undefined,
      };

      const config = editingConfig
        ? await updateAndRefreshGeneratedConfig(editingConfig.id, payload)
        : await generateAndSaveConfig(payload);

      setLastConfig(config);
      onConfigGenerated(config);
      toast.success(editingConfig ? t('toast.updatedSuccess') : t('toast.generatedSuccess'));
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const getPublicLink = (config: GeneratedConfig) => {
    const path = `/api/s/${config.id}?key=${config.token}`;
    return origin ? `${origin}${path}` : path;
  };

  const getClashImportUrl = (config: GeneratedConfig) => {
    const link = getPublicLink(config);
    const nameParam = config.name ? `&name=${encodeURIComponent(config.name)}` : '';
    return `clash://install-config?url=${encodeURIComponent(link)}${nameParam}`;
  };

  const backendDisplayHost = (() => {
    try {
      return new URL(backendUrl.trim()).host;
    } catch {
      return backendUrl.trim() || '—';
    }
  })();

  return (
    <div className="space-y-4">
      {editingConfig && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <PencilLine className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5 sm:mt-0" />
            <div className="min-w-0">
              <p className="font-medium text-foreground">
                {t('editingBannerTitle', {
                  name: editingConfig.name || t('untitled'),
                })}
              </p>
              <p className="text-xs text-muted-foreground">{t('editingBannerDesc')}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearDraft}
            className="shrink-0 self-end sm:self-center"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('cancelEdit')}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Form Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Select Sources */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold">
                      1
                    </span>
                    <CardTitle className="text-base">{t('selectSourcesTitle')}</CardTitle>
                    {subscriptions.length > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        {t('selectedCount', {
                          selected: totalSelectedCount,
                          total: subscriptions.length,
                        })}
                      </Badge>
                    )}
                  </div>
                  <CardDescription>{t('selectSourcesDesc')}</CardDescription>
                </div>

                {subscriptions.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleToggleSelectAll}
                      disabled={enabledSubscriptions.length === 0}
                    >
                      {allEnabledSelected ? t('clearSelection') : t('selectAll')}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onRequestAddSubscription}
                    >
                      <Plus className="h-4 w-4" />
                      {t('quickAddSource')}
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {subscriptions.length > 5 && (
                <div className="relative">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                    placeholder={t('searchSourcesPlaceholder')}
                    className="pl-9 h-9"
                  />
                </div>
              )}

              {subscriptions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-10 px-4 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground mb-3">
                    <Rss className="h-5 w-5" />
                  </div>
                  <p className="font-medium text-sm">{t('noSubscriptions')}</p>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                    {t('noSubscriptionsHint')}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-4"
                    onClick={onRequestAddSubscription}
                  >
                    <Plus className="h-4 w-4" />
                    {t('addFirstSubscription')}
                  </Button>
                </div>
              ) : filteredSubscriptions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  {t('noSearchMatch')}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredSubscriptions.map((sub) => {
                    const checked = validSelectedSubs.includes(sub.id);
                    const isRaw = Boolean(sub.content);
                    const isDisabled = sub.enabled === false;
                    return (
                      <div
                        key={sub.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleToggleSub(sub.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSub(sub.id);
                          }
                        }}
                        className={cn(
                          'flex items-start gap-3 rounded-xl border p-3 text-left transition-all select-none',
                          checked
                            ? 'border-primary bg-primary/[0.04] ring-1 ring-primary/30'
                            : 'hover:bg-accent/50 hover:border-foreground/20',
                          isDisabled && !checked && 'opacity-60'
                        )}
                      >
                        <Checkbox
                          id={`sub-pick-${sub.id}`}
                          checked={checked}
                          onCheckedChange={() => handleToggleSub(sub.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-medium text-sm truncate">{sub.name}</span>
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
                            {isDisabled && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-muted-foreground">
                                {t('sourceDisabled')}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground font-mono truncate">
                            {sub.url || t('typeRaw')}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {extraUrls.length > 0 && (
                <div className="rounded-lg border border-dashed bg-muted/40 p-3 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('preservedUrlsTitle')}
                  </p>
                  <div className="space-y-1.5">
                    {extraUrls.map((url) => (
                      <div
                        key={url}
                        className="flex items-center justify-between gap-2 rounded-md bg-background px-2.5 py-1.5 border text-xs font-mono"
                      >
                        <span className="truncate">{url}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="h-6 w-6 shrink-0"
                          onClick={() => setExtraUrls((prev) => prev.filter((u) => u !== url))}
                          aria-label={t('removeUrl')}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Step 2: Configuration */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold">
                  2
                </span>
                <CardTitle className="text-base">{t('configurationTitle')}</CardTitle>
              </div>
              <CardDescription>{t('configurationDesc')}</CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="config-name">{t('configurationNameLabel')}</Label>
                  <Input
                    id="config-name"
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    placeholder={t('configurationNamePlaceholder')}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="target-platform">{t('targetPlatformLabel')}</Label>
                  <Select value={target} onValueChange={setTarget}>
                    <SelectTrigger id="target-platform" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TARGET_OPTIONS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Backend URL */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Label>{t('backendUrlLabel')}</Label>
                    <a
                      href="https://github.com/tindy2013/subconverter/blob/master/README-docker.md"
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
                    >
                      {t('backendDocLink')}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('settings')}
                    className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    {t('managePresets')}
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <Select
                    value={backendSelectValue}
                    onValueChange={(val) => {
                      if (val !== CUSTOM_SELECT_VALUE) setBackendUrl(val);
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t('backendSelectPlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {backendPresets.map((b) => (
                        <SelectItem key={b.url} value={b.url}>
                          {b.label}
                        </SelectItem>
                      ))}
                      <SelectItem value={CUSTOM_SELECT_VALUE}>{t('customUrlOption')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    value={backendUrl}
                    onChange={(e) => setBackendUrl(e.target.value)}
                    placeholder={t('backendCustomPlaceholder')}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              {/* Remote Config */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="use-custom-config">{t('remoteConfigLabel')}</Label>
                    <a
                      href="https://github.com/ACL4SSR/ACL4SSR/tree/master/Clash/config"
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
                    >
                      {t('remoteConfigDocLink')}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('settings')}
                      className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      {t('managePresets')}
                    </button>
                    <Switch
                      id="use-custom-config"
                      checked={useCustomConfig}
                      onCheckedChange={setUseCustomConfig}
                    />
                  </div>
                </div>
                {useCustomConfig && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <Select
                      value={remoteConfigSelectValue}
                      onValueChange={(val) => {
                        if (val !== CUSTOM_SELECT_VALUE) setConfigUrl(val);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t('remoteConfigSelectPlaceholder')} />
                      </SelectTrigger>
                      <SelectContent>
                        {remoteConfigPresets.map((c) => (
                          <SelectItem key={c.url} value={c.url}>
                            {c.label}
                          </SelectItem>
                        ))}
                        <SelectItem value={CUSTOM_SELECT_VALUE}>{t('customUrlOption')}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      value={configUrl}
                      onChange={(e) => setConfigUrl(e.target.value)}
                      placeholder={t('remoteConfigCustomPlaceholder')}
                      className="font-mono text-xs"
                    />
                  </div>
                )}
              </div>

              {/* Advanced Options */}
              <Collapsible
                open={advancedOpen}
                onOpenChange={setAdvancedOpen}
                className="rounded-xl border bg-muted/20"
              >
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-accent/40 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="text-sm font-semibold">{t('advancedTitle')}</span>
                      {!advancedOpen && activeAdvancedTags.length > 0 && (
                        <div className="flex items-center gap-1 flex-wrap">
                          {activeAdvancedTags.map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-[11px] font-normal">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <ChevronsUpDown className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                </CollapsibleTrigger>

                <CollapsibleContent className="px-4 pb-4 pt-2 space-y-5 border-t">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <OptionSwitch
                      id="emoji"
                      label={t('advanced.emoji.label')}
                      checked={emoji}
                      onCheckedChange={setEmoji}
                      tooltip={t('advanced.emoji.tooltip')}
                    />
                    <OptionSwitch
                      id="udp"
                      label={t('advanced.udp.label')}
                      checked={udp}
                      onCheckedChange={setUdp}
                      tooltip={t('advanced.udp.tooltip')}
                    />
                    <OptionSwitch
                      id="tfo"
                      label={t('advanced.tfo.label')}
                      checked={tfo}
                      onCheckedChange={setTfo}
                      tooltip={t('advanced.tfo.tooltip')}
                    />
                    <OptionSwitch
                      id="scv"
                      label={t('advanced.scv.label')}
                      checked={scv}
                      onCheckedChange={setScv}
                      tooltip={t('advanced.scv.tooltip')}
                    />
                    <OptionSwitch
                      id="expand"
                      label={t('advanced.expand.label')}
                      checked={expand}
                      onCheckedChange={setExpand}
                      tooltip={t('advanced.expand.tooltip')}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <LabelWithTooltip
                        htmlFor="include"
                        label={t('includeLabel')}
                        tooltip={t('includeTooltip')}
                      />
                      <Input
                        id="include"
                        value={include}
                        onChange={(e) => setInclude(e.target.value)}
                        placeholder="e.g. (HK|SG|JP)"
                        className="font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-2">
                      <LabelWithTooltip
                        htmlFor="exclude"
                        label={t('excludeLabel')}
                        tooltip={t('excludeTooltip')}
                      />
                      <Input
                        id="exclude"
                        value={exclude}
                        onChange={(e) => setExclude(e.target.value)}
                        placeholder="e.g. (Expire|Traffic|剩余|过期)"
                        className="font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Label>{t('advanced.custom.label')}</Label>
                        <a
                          href="https://github.com/tindy2013/subconverter/blob/master/README-docker.md"
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
                        >
                          {t('advanced.custom.docLink')}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddCustomParam}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t('advanced.custom.add')}
                      </Button>
                    </div>
                    {customParams.map((param) => (
                      <div key={param.id} className="flex gap-2 items-center">
                        <Input
                          placeholder={t('advanced.custom.keyPlaceholder')}
                          value={param.key}
                          onChange={(e) => handleCustomParamChange(param.id, 'key', e.target.value)}
                          className="flex-1 font-mono text-xs"
                        />
                        <Input
                          placeholder={t('advanced.custom.valuePlaceholder')}
                          value={param.value}
                          onChange={(e) =>
                            handleCustomParamChange(param.id, 'value', e.target.value)
                          }
                          className="flex-1 font-mono text-xs"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleRemoveCustomParam(param.id)}
                          aria-label={t('removeParam')}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </CardContent>
          </Card>
        </div>

        {/* Sticky Summary & Output Column */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-22">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{t('summaryTitle')}</CardTitle>
                <Badge variant={editingConfig ? 'default' : 'secondary'} className="text-[11px]">
                  {editingConfig ? t('modeUpdate') : t('modeCreate')}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">{t('summarySources')}</dt>
                  <dd className="font-medium">
                    {totalSelectedCount > 0 ? (
                      <Badge variant="outline">{totalSelectedCount}</Badge>
                    ) : (
                      <span className="text-muted-foreground text-xs">{t('summaryNone')}</span>
                    )}
                  </dd>
                </div>

                {validSelectedSubs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {validSelectedSubs.slice(0, 6).map((id) => {
                      const sub = subById.get(id);
                      if (!sub) return null;
                      return (
                        <Badge
                          key={id}
                          variant="secondary"
                          className="text-[11px] max-w-[140px] truncate"
                        >
                          {sub.name}
                        </Badge>
                      );
                    })}
                    {validSelectedSubs.length > 6 && (
                      <Badge variant="secondary" className="text-[11px]">
                        +{validSelectedSubs.length - 6}
                      </Badge>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t">
                  <dt className="text-muted-foreground">{t('targetPlatformLabel')}</dt>
                  <dd className="font-medium">{getTargetLabel(target)}</dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">{t('summaryBackend')}</dt>
                  <dd className="font-mono text-xs truncate max-w-[180px]" title={backendUrl}>
                    {backendDisplayHost}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">{t('summaryRemoteConfig')}</dt>
                  <dd className="text-xs font-medium">
                    {useCustomConfig ? t('enabledLabel') : t('disabledLabel')}
                  </dd>
                </div>
              </dl>

              <div className="pt-2 space-y-2">
                <Button
                  type="button"
                  onClick={handleGenerate}
                  disabled={loading || totalSelectedCount === 0}
                  className="w-full h-10"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {editingConfig ? t('updatingButton') : t('generatingButton')}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      {editingConfig ? t('updateButton') : t('generateButton')}
                    </>
                  )}
                </Button>
                {loading && (
                  <p className="text-[11px] text-center text-muted-foreground">
                    {t('generatingHint')}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {lastConfig && (
            <Card className="border-emerald-500/40 bg-emerald-500/[0.04]">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <CardTitle className="text-sm">{t('generatedLinkTitle')}</CardTitle>
                </div>
                <CardDescription className="text-xs">
                  {t('generatedLinkHint')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-1.5">
                  <Input
                    readOnly
                    value={getPublicLink(lastConfig)}
                    className="h-9 text-xs font-mono bg-background"
                  />
                  <CopyButton
                    value={getPublicLink(lastConfig)}
                    copiedMessage={t('toast.copied')}
                    tooltip={t('copyLink')}
                    variant="outline"
                    size="icon"
                    className="shrink-0"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {isClashTarget(lastConfig.target) && (
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      className="flex-1"
                      asChild
                    >
                      <a href={getClashImportUrl(lastConfig)}>
                        <Download className="h-3.5 w-3.5" />
                        {t('importToClash')}
                      </a>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => window.open(getPublicLink(lastConfig), '_blank')}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {t('openLink')}
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-xs text-muted-foreground"
                  onClick={() => onNavigateTab('history')}
                >
                  {t('viewInHistory')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
});
