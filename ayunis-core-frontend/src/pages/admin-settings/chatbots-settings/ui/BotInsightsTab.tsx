import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@ayunis/ui/components/card';
import { Tabs, TabsList, TabsTrigger } from '@ayunis/ui/components/tabs';
import { sampleStats } from '@/pages/admin-settings/chatbots-settings/model/usage';
import { BotUsageChart } from './BotUsageChart';
import { InfoHint } from '@/shared/ui/info-hint';
import { Progress } from '@ayunis/ui/components/progress';
import type { Chatbot } from '@/pages/admin-settings/chatbots-settings/model/chatbots';

export function BotInsightsTab({ chatbot }: Readonly<{ chatbot: Chatbot }>) {
  const { t, i18n } = useTranslation('admin-settings-chatbots');
  const [period, setPeriod] = useState('7');
  const [chats, questions, misses] = sampleStats(chatbot.id, period === '30');
  const share = questions
    ? (misses / questions).toLocaleString(i18n.language, {
        style: 'percent',
        maximumFractionDigits: 1,
      })
    : '–';
  const stats = {
    chats: chats.toLocaleString(i18n.language),
    questions: questions.toLocaleString(i18n.language),
    misses: misses.toLocaleString(i18n.language),
  };
  return (
    <>
      <MonthlyCredits chatbot={chatbot} />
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
        <CardContent className="space-y-6">
          <dl className="grid gap-3 @sm:grid-cols-3">
            {(['chats', 'questions', 'misses'] as const).map((key) => (
              <div key={key} className="space-y-1">
                <dt className="text-sm text-muted-foreground">
                  <InfoHint
                    label={t(`stats.${key}`)}
                    hint={t(`stats.${key}Hint`)}
                    testId={`bot-stat-hint-${key}`}
                  />
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {stats[key]}
                  {key === 'misses' && (
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      {share}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <BotUsageChart botId={chatbot.id} month={period === '30'} />
        </CardContent>
      </Card>
    </>
  );
}

function MonthlyCredits({ chatbot }: Readonly<{ chatbot: Chatbot }>) {
  const { t, i18n } = useTranslation('admin-settings-chatbots');
  const limit = Number(chatbot.credits);
  const month = new Date().toLocaleDateString(i18n.language, { month: 'long' });
  const credits = t('credits', {
    used: chatbot.used.toLocaleString(i18n.language),
    limit: limit.toLocaleString(i18n.language),
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('usage', { month })}</CardTitle>
        <CardDescription>
          {limit ? credits : t('stats.noLimit')}
        </CardDescription>
      </CardHeader>
      {limit > 0 && (
        <CardContent>
          <Progress
            value={Math.min(100, (chatbot.used / limit) * 100)}
            aria-label={t('usage', { month })}
            aria-valuetext={credits}
          />
        </CardContent>
      )}
    </Card>
  );
}
