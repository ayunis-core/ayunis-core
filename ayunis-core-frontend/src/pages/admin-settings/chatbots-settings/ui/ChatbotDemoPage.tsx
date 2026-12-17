import { useMemo } from 'react';
import { useForm, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@ayunis/ui/components/form';
import { Tabs, TabsList, TabsTrigger } from '@ayunis/ui/components/tabs';
import {
  exampleChatbots,
  placements,
  type BotSettings,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { useDemoSettings } from '@/pages/admin-settings/chatbots-settings/model/demo-site';
import { settingsOf } from '@/pages/admin-settings/chatbots-settings/model/settings';
import { InlinePreview } from './ChatPreview';

export default function ChatbotDemoPage() {
  const { t } = useTranslation('admin-settings-chatbots');
  const stored = useDemoSettings();
  const example = useMemo(() => settingsOf(exampleChatbots[0], t), [t]);
  const form = useForm<BotSettings>({ values: stored ?? example });
  return (
    <Form {...form}>
      <div className="flex h-dvh flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2">
          <div>
            <h1 className="text-sm font-medium">{t('demo.title')}</h1>
            <p className="text-xs text-muted-foreground">{t('demo.hint')}</p>
          </div>
          <PlacementSwitch />
        </header>
        <DemoSite />
      </div>
    </Form>
  );
}

function PlacementSwitch() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control, setValue } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  return (
    <Tabs
      value={placement}
      onValueChange={(next) => {
        const match = placements.find((key) => key === next);
        if (match) setValue('placement', match);
      }}
    >
      <TabsList aria-label={t('placement')} data-testid="demo-placement">
        {placements.map((key) => (
          <TabsTrigger key={key} value={key} data-testid={`demo-${key}`}>
            {t(key)}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

function DemoSite() {
  const { control } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  return <InlinePreview key={placement} surface="citizen" />;
}
