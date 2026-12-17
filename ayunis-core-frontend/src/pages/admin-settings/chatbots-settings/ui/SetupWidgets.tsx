import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import { Alert, AlertDescription } from '@ayunis/ui/components/alert';
import { Card, CardContent } from '@ayunis/ui/components/card';
import {
  instructionsOf,
  skillNames,
  type Answers,
} from '@/pages/admin-settings/chatbots-settings/model/setup-flow';

export function SetupSummary({ answers }: Readonly<{ answers: Answers }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const rows = [
    ['name', answers.name],
    ['instructions', instructionsOf(answers, t)],
    ['site', answers.site],
    ['where', t(answers.where)],
    ['tone', answers.tone || t('wizard.tone.friendly.label')],
    ['knowledge', t('wizard.knowledgeFact', { site: answers.site })],
    ['skills', skillNames(answers.skills).join(', ') || t('wizard.none')],
    ['model', answers.modelName],
    [
      'design',
      t(`wizard.design.${answers.design}.title`, { site: answers.site }),
    ],
    [
      'limit',
      t('wizard.perMonth', {
        limit: answers.limit.toLocaleString(t('locale')),
      }),
    ],
  ];
  return (
    <div className="space-y-3" data-testid="setup-summary">
      <Card className="py-2">
        <CardContent>
          <dl className="divide-y text-sm">
            {rows.map(([key, value]) => (
              <div key={key} className="flex gap-4 py-2">
                <dt className="w-24 shrink-0 text-muted-foreground">
                  {t(`wizard.facts.${key}`)}
                </dt>
                <dd className="min-w-0 wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <Alert>
        <Info />
        <AlertDescription>{t('wizard.draftHint')}</AlertDescription>
      </Alert>
    </div>
  );
}
