import { Link } from '@tanstack/react-router';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@ayunis/ui/components/card';
import { CopyButton } from '@/shared/ui/copy-button';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { BotField } from './BotField';
import { PlacementOptions } from './PlacementOptions';

export function BotWebsiteTab({ botId }: Readonly<{ botId: string }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <>
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <CardTitle>{t('placement')}</CardTitle>
            <CardDescription>{t('integrationHint')}</CardDescription>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/chatbot-demo" target="_blank" data-testid="demo-open">
              <ExternalLink />
              {t('demo.open')}
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <PlacementOptions />
        </CardContent>
      </Card>
      <Installation botId={botId} />
    </>
  );
}

function Installation({ botId }: Readonly<{ botId: string }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('integration')}</CardTitle>
        <CardDescription>{t('install.hint')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <BotField name="website" placeholder={t('sourceHint')} />
        <Snippet
          label={t('install.script')}
          testId="copy-embed"
          code='<script defer src="https://ayunis.example/chat.js" data-org="musterstadt"></script>'
        />
        {placement === 'inline' && (
          <Snippet
            label={t('install.placeholder')}
            testId="copy-placeholder"
            code={`<div data-ayunisbot="${botId}"></div>`}
          />
        )}
      </CardContent>
    </Card>
  );
}

function Snippet({
  label,
  code,
  testId,
}: Readonly<{ label: string; code: string; testId: string }>) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <CopyButton label={label} value={code} testId={testId} />
      </div>
      <code className="block rounded-md bg-muted p-3 text-xs wrap-anywhere select-all">
        {code}
      </code>
    </div>
  );
}
