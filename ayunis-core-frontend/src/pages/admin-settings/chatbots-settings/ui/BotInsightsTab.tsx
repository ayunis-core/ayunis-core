import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { Switch } from '@ayunis/ui/components/switch';
import { Label } from '@ayunis/ui/components/label';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@ayunis/ui/components/card';
import { Item, ItemContent, ItemTitle } from '@ayunis/ui/components/item';
import { Tabs, TabsList, TabsTrigger } from '@ayunis/ui/components/tabs';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@ayunis/ui/components/alert-dialog';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';

function sampleStats(id: string, month: boolean) {
  if (id === 'service') return month ? [642, 1527, 51] : [158, 362, 14];
  if (id === 'law') return month ? [114, 249, 21] : [26, 62, 7];
  return [0, 0, 0];
}

type AddKnowledge = () => void;

export function BotInsightsTab({
  id,
  onAddKnowledge,
}: Readonly<{ id: string; onAddKnowledge: AddKnowledge }>) {
  const { t, i18n } = useTranslation('admin-settings-chatbots');
  const [period, setPeriod] = useState('7');
  const [chats, questions, misses] = sampleStats(id, period === '30');
  const stats = {
    chats: chats.toLocaleString(i18n.language),
    questions: questions.toLocaleString(i18n.language),
    misses: questions
      ? (misses / questions).toLocaleString(i18n.language, {
          style: 'percent',
          maximumFractionDigits: 1,
        })
      : '–',
  };
  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>{t('stats.title')}</CardTitle>
            <Tabs value={period} onValueChange={setPeriod}>
              <TabsList>
                {[7, 30].map((days) => (
                  <TabsTrigger key={days} value={String(days)}>
                    {t('stats.days', { count: days })}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <CardDescription>{t('stats.hint')}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 @sm:grid-cols-3">
            {(['chats', 'questions', 'misses'] as const).map((key) => (
              <div key={key} className="space-y-1">
                <dt className="text-sm text-muted-foreground">
                  {t(`stats.${key}`)}
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {stats[key]}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <OpenQuestions month={period === '30'} onAddKnowledge={onAddKnowledge} />
    </>
  );
}

function OpenQuestions({
  month,
  onAddKnowledge,
}: Readonly<{ month: boolean; onAddKnowledge: AddKnowledge }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const [collect, openQuestions] = useWatch({
    control,
    name: ['collect', 'openQuestions'],
  });
  const pending = month ? openQuestions : openQuestions.slice(0, 2);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('stats.open')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <CollectSwitch enabled={collect} />
        {collect && !pending.length && (
          <p className="text-sm text-muted-foreground">{t('stats.empty')}</p>
        )}
        {collect &&
          pending.map((question) => (
            <Item
              key={question}
              size="sm"
              variant="outline"
              className="flex-wrap"
            >
              <ItemContent className="basis-48">
                <ItemTitle>{question}</ItemTitle>
              </ItemContent>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={onAddKnowledge}
                data-testid="bot-add-knowledge"
              >
                {t('stats.addKnowledge')}
              </Button>
            </Item>
          ))}
      </CardContent>
    </Card>
  );
}

function CollectSwitch({ enabled }: Readonly<{ enabled: boolean }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { setValue } = useFormContext<BotSettings>();
  const [open, setOpen] = useState(false);
  function confirm() {
    setValue('collect', !enabled, { shouldDirty: true });
    if (enabled) setValue('openQuestions', [], { shouldDirty: true });
  }
  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor="bot-collect">{t('stats.collect')}</Label>
      <Switch
        id="bot-collect"
        checked={enabled}
        onCheckedChange={() => setOpen(true)}
      />
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t(enabled ? 'stats.stop' : 'stats.start')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(enabled ? 'stats.clear' : 'stats.privacy')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={confirm}>
              {t(enabled ? 'stats.off' : 'stats.on')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
