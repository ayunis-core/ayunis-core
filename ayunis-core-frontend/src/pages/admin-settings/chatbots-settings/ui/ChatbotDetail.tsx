import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import {
  useForm,
  useFormContext,
  useWatch,
  type FieldErrors,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Form } from '@ayunis/ui/components/form';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ayunis/ui/components/tabs';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import SettingsLayout from '@/pages/admin-settings/admin-settings-layout';
import {
  type Chatbot,
  type BotSettings,
  statusOf,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import {
  settingsOf,
  requiredSteps,
  useSettingsSchema,
  type SetupStep,
} from '@/pages/admin-settings/chatbots-settings/model/settings';
import { publishDemoSettings } from '@/pages/admin-settings/chatbots-settings/model/demo-site';
import { BotSettingsTab } from './BotSettingsTab';
import { BotSkillsTab } from './BotSkillsTab';
import { BotKnowledgeTab } from './BotKnowledgeTab';
import { BotWebsiteTab } from './BotWebsiteTab';
import { ChatPreview, type PreviewView } from './ChatPreview';
import { DraftChecklist } from './DraftChecklist';
import { useOpenSteps } from '@/pages/admin-settings/chatbots-settings/model/useOpenSteps';
import { TestDialog } from './TestDialog';
import { SetupProgressContext } from '@/pages/admin-settings/chatbots-settings/model/setup-progress';
import { BotDesignTab } from './BotDesignTab';
import { BotInsightsTab } from './BotInsightsTab';

const botTabs = [
  'settings',
  'knowledge',
  'skills',
  'design',
  'embed',
  'insights',
] as const;

function useBotTab() {
  const { tab } = useSearch({
    from: '/_authenticated/admin-settings/chatbots',
  });
  const navigate = useNavigate({ from: '/admin-settings/chatbots' });
  const active = botTabs.find((key) => key === tab) ?? 'settings';
  function setTab(next: string) {
    void navigate({
      replace: true,
      search: (previous) => ({
        ...previous,
        tab: next === 'settings' ? undefined : next,
      }),
    });
  }
  return [active, setTab] as const;
}

interface ChatbotDetailProps {
  chatbot: Chatbot;
  empty: boolean;
  onSave: (fields: BotSettings) => void;
}

export function ChatbotDetail({
  chatbot,
  empty,
  onSave,
}: Readonly<ChatbotDetailProps>) {
  const { t } = useTranslation('admin-settings-layout');
  const { t: botText } = useTranslation('admin-settings-chatbots');
  const status = statusOf(chatbot);
  const schema = useSettingsSchema();
  const form = useForm<BotSettings>({
    defaultValues: settingsOf(chatbot, botText),
    resolver: zodResolver(schema),
  });
  const [tab, setTab] = useBotTab();
  const [view, setView] = useState<PreviewView>('chat');
  const [testing, setTesting] = useState(false);
  const [listed, setListed] = useState<{ tab: string; open: boolean }>();
  const progress = useSetupProgressState(chatbot.active);
  function save(settings: BotSettings) {
    onSave(settings);
    form.reset(settings);
  }
  function showError(errors: FieldErrors<BotSettings>) {
    if (errors.website) setTab('embed');
    else setTab('settings');
  }
  function openStep(step: SetupStep) {
    if (step === 'test') {
      setTesting(true);
      return;
    }
    setTab(stepTabs[step]);
    if (step === 'limit') requestAnimationFrame(() => form.setFocus('credits'));
  }
  function toggleActive() {
    form.setValue('active', !chatbot.active, { shouldDirty: true });
    void form.handleSubmit(save, showError)();
  }
  return (
    <Form {...form}>
      <SetupProgressContext.Provider value={progress}>
        <DemoPublisher />
        <SettingsLayout
          breadcrumbs={[
            {
              label: t('layout.chatbots'),
              href: '/admin-settings/chatbots',
              search: empty ? { empty } : {},
            },
            { label: chatbot.name || botText('create') },
          ]}
          badge={
            <Badge variant={status === 'active' ? 'default' : 'secondary'}>
              {botText(status)}
            </Badge>
          }
          action={
            <SettingsActions
              active={chatbot.active}
              onToggle={toggleActive}
              testing={testing}
              onTesting={setTesting}
            />
          }
        >
          <Tabs
            value={tab}
            onValueChange={setTab}
            className="@container space-y-4"
          >
            <BotTabs />
            {!(chatbot.active && progress.embedded) && (
              <DraftChecklist
                expanded={
                  listed?.tab === tab ? listed.open : tab === 'settings'
                }
                onExpandedChange={(open) => setListed({ tab, open })}
                onStep={openStep}
              />
            )}
            <div
              className={
                tab === 'design'
                  ? 'grid items-start gap-5 @2xl:grid-cols-2'
                  : undefined
              }
            >
              <form
                className="min-w-0"
                id="bot-settings"
                onSubmit={(event) =>
                  void form.handleSubmit(save, showError)(event)
                }
              >
                <TabsContent value="settings" className="space-y-4">
                  <BotSettingsTab
                    chatbot={chatbot}
                    onInsights={() => setTab('insights')}
                  />
                </TabsContent>
                <TabsContent value="design" className="space-y-4">
                  <BotDesignTab onPlacement={() => setView('site')} />
                </TabsContent>
                <TabsContent value="insights" className="space-y-4">
                  <BotInsightsTab chatbot={chatbot} />
                </TabsContent>
              </form>
              <TabsContent value="knowledge">
                <BotKnowledgeTab />
              </TabsContent>
              <TabsContent value="skills">
                <BotSkillsTab />
              </TabsContent>
              <TabsContent value="embed" className="space-y-4">
                <BotWebsiteTab botId={chatbot.id} />
              </TabsContent>
              {tab === 'design' && (
                <ChatPreview view={view} onViewChange={setView} />
              )}
            </div>
            {tab !== 'insights' && <SaveRow />}
          </Tabs>
        </SettingsLayout>
      </SetupProgressContext.Provider>
    </Form>
  );
}

const stepTabs = {
  limit: 'settings',
  website: 'embed',
  knowledge: 'knowledge',
  design: 'design',
  embed: 'embed',
} as const;

function useSetupProgressState(live: boolean) {
  const [tested, setTested] = useState(live);
  const [embedded, setEmbedded] = useState(live);
  return useMemo(
    () => ({
      tested,
      embedded,
      markTested: () => setTested(true),
      markEmbedded: () => setEmbedded(true),
    }),
    [tested, embedded],
  );
}

function DemoPublisher() {
  const { control, getValues } = useFormContext<BotSettings>();
  const values = useWatch({ control });
  useEffect(() => {
    publishDemoSettings(getValues());
  }, [values, getValues]);
  return null;
}

function BotTabs() {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <TabsList className="flex-wrap">
      {botTabs.map((tab) => (
        <TabsTrigger
          className="grow basis-1/4 @md:basis-auto"
          key={tab}
          value={tab}
          data-testid={`bot-${tab}`}
        >
          {t(`tabs.${tab}`)}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

function SettingsActions({
  active,
  onToggle,
  testing,
  onTesting,
}: Readonly<{
  active: boolean;
  onToggle: () => void;
  testing: boolean;
  onTesting: (open: boolean) => void;
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const open = useOpenSteps();
  const blocked = !active && open.some((step) => requiredSteps.includes(step));
  return (
    <>
      <TestDialog open={testing} onOpenChange={onTesting} />
      <Button
        type="button"
        size="sm"
        variant={active ? 'outline' : 'default'}
        disabled={blocked}
        title={blocked ? t('draftHint.blocked') : undefined}
        onClick={onToggle}
        data-testid="bot-active"
      >
        {t(active ? 'draftHint.deactivate' : 'draftHint.activate')}
      </Button>
    </>
  );
}

function SaveRow() {
  const { t } = useTranslation('admin-settings-chatbots');
  const {
    formState: { isDirty },
  } = useFormContext<BotSettings>();
  return (
    <div className="flex justify-end">
      <Button
        form="bot-settings"
        type="submit"
        disabled={!isDirty}
        data-testid="bot-save"
      >
        {t('save')}
      </Button>
    </div>
  );
}
