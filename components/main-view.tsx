'use client';

import { useState } from 'react';
import { Wand2, Rss, History, SlidersHorizontal } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { SubscriptionList } from './subscription-list';
import { Converter, type ConverterDraft } from './converter';
import { GeneratedList } from './generated-list';
import { Settings } from './settings';
import { useTranslations } from 'next-intl';
import {
  getSubscriptions,
  getGeneratedConfigs,
  getBackendUrls,
  getRemoteConfigs,
  Subscription,
  GeneratedConfig,
  BackendUrl,
  RemoteConfig,
} from '@/app/actions';

export type MainTab = 'convert' | 'subscriptions' | 'history' | 'settings';

interface MainViewProps {
  initialSubscriptions: Subscription[];
  initialConfigs: GeneratedConfig[];
  initialBackends: BackendUrl[];
  initialRemoteConfigs: RemoteConfig[];
}

export function MainView({
  initialSubscriptions,
  initialConfigs,
  initialBackends,
  initialRemoteConfigs,
}: MainViewProps) {
  const t = useTranslations('Main');

  const [activeTab, setActiveTab] = useState<MainTab>('convert');
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(initialSubscriptions);
  const [configs, setConfigs] = useState<GeneratedConfig[]>(initialConfigs);
  const [backends, setBackends] = useState<BackendUrl[]>(initialBackends);
  const [remoteConfigs, setRemoteConfigs] = useState<RemoteConfig[]>(initialRemoteConfigs);

  const [loadingSubscriptions, setLoadingSubscriptions] = useState(false);
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [loadingBackends, setLoadingBackends] = useState(false);
  const [loadingRemoteConfigs, setLoadingRemoteConfigs] = useState(false);

  const [converterDraft, setConverterDraft] = useState<ConverterDraft | null>(null);
  const [converterSessionKey, setConverterSessionKey] = useState(0);
  const [subDialogOpen, setSubDialogOpen] = useState(false);

  const refreshSubscriptions = async () => {
    setLoadingSubscriptions(true);
    try {
      const subs = await getSubscriptions();
      setSubscriptions(subs);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSubscriptions(false);
    }
  };

  const refreshConfigs = async () => {
    setLoadingConfigs(true);
    try {
      const confs = await getGeneratedConfigs();
      setConfigs(confs);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingConfigs(false);
    }
  };

  const refreshBackends = async () => {
    setLoadingBackends(true);
    try {
      const backs = await getBackendUrls();
      setBackends(backs);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingBackends(false);
    }
  };

  const refreshRemoteConfigs = async () => {
    setLoadingRemoteConfigs(true);
    try {
      const remotes = await getRemoteConfigs();
      setRemoteConfigs(remotes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingRemoteConfigs(false);
    }
  };

  const handleRequestAddSubscription = () => {
    setActiveTab('subscriptions');
    setSubDialogOpen(true);
  };

  const handleOpenInConverter = (config: GeneratedConfig, mode: 'edit' | 'clone') => {
    setConverterDraft({ config, mode });
    setConverterSessionKey((k) => k + 1);
    setActiveTab('convert');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearDraft = () => {
    setConverterDraft(null);
    setConverterSessionKey((k) => k + 1);
  };

  const activeSubCount = subscriptions.filter((s) => s.enabled !== false).length;

  return (
    <div className="container mx-auto py-6 sm:py-8 px-4 max-w-6xl">
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as MainTab)}
        className="space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <TabsList className="h-11 p-1 w-full sm:w-auto grid grid-cols-4 sm:inline-flex bg-muted/80 border">
            <TabsTrigger value="convert" className="gap-1.5 px-2.5 sm:px-4">
              <Wand2 className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('tabs.convert')}</span>
            </TabsTrigger>
            <TabsTrigger value="subscriptions" className="gap-1.5 px-2.5 sm:px-4">
              <Rss className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('tabs.subscriptions')}</span>
              {subscriptions.length > 0 && (
                <Badge
                  variant="secondary"
                  className="hidden sm:inline-flex h-5 min-w-5 px-1.5 text-[11px] font-medium"
                >
                  {activeSubCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-1.5 px-2.5 sm:px-4">
              <History className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('tabs.history')}</span>
              {configs.length > 0 && (
                <Badge
                  variant="secondary"
                  className="hidden sm:inline-flex h-5 min-w-5 px-1.5 text-[11px] font-medium"
                >
                  {configs.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5 px-2.5 sm:px-4">
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('tabs.settings')}</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent
          value="convert"
          forceMount
          className="space-y-4 data-[state=inactive]:hidden"
        >
          <Converter
            key={converterSessionKey}
            subscriptions={subscriptions}
            backends={backends}
            remoteConfigs={remoteConfigs}
            initialDraft={converterDraft}
            onClearDraft={handleClearDraft}
            onConfigGenerated={refreshConfigs}
            onNavigateTab={setActiveTab}
            onRequestAddSubscription={handleRequestAddSubscription}
          />
        </TabsContent>

        <TabsContent
          value="subscriptions"
          forceMount
          className="space-y-4 data-[state=inactive]:hidden"
        >
          <SubscriptionList
            subscriptions={subscriptions}
            onUpdate={refreshSubscriptions}
            isLoading={loadingSubscriptions}
            externalAddOpen={subDialogOpen}
            onExternalAddOpenChange={setSubDialogOpen}
          />
        </TabsContent>

        <TabsContent
          value="history"
          forceMount
          className="space-y-4 data-[state=inactive]:hidden"
        >
          <GeneratedList
            configs={configs}
            subscriptions={subscriptions}
            onUpdate={refreshConfigs}
            onEditInConverter={(cfg) => handleOpenInConverter(cfg, 'edit')}
            onCloneToConverter={(cfg) => handleOpenInConverter(cfg, 'clone')}
            onNavigateToConvert={() => setActiveTab('convert')}
            isLoading={loadingConfigs}
          />
        </TabsContent>

        <TabsContent
          value="settings"
          forceMount
          className="space-y-4 data-[state=inactive]:hidden"
        >
          <Settings
            backends={backends}
            remoteConfigs={remoteConfigs}
            onBackendsUpdate={refreshBackends}
            onRemoteConfigsUpdate={refreshRemoteConfigs}
            loadingBackends={loadingBackends}
            loadingRemoteConfigs={loadingRemoteConfigs}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
