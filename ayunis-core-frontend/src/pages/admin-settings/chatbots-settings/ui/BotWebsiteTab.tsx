import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Mail } from 'lucide-react';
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
import { useSetupProgress } from '@/pages/admin-settings/chatbots-settings/model/setup-progress';
import { BotField } from './BotField';

const script =
  '<script defer src="https://ayunis.example/chat.js" data-org="musterstadt"></script>';

export function BotWebsiteTab({ botId }: Readonly<{ botId: string }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  const slot =
    placement === 'inline' && `<div data-ayunisbot="${botId}"></div>`;
  const steps = [
    'website',
    'copy',
    'paste',
    ...(slot ? (['inline'] as const) : []),
    'activate',
  ] as const;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('integration')}</CardTitle>
        <CardDescription>{t('install.hint')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ol
          className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground"
          aria-label={t('install.howTo')}
          data-testid="bot-install-steps"
        >
          {steps.map((step) => (
            <li key={step}>{t(`install.steps.${step}`)}</li>
          ))}
        </ol>
        <BotField name="website" placeholder={t('sourceHint')} />
        <Snippet
          label={t('install.script')}
          testId="copy-embed"
          code={script}
        />
        {slot && (
          <Snippet
            label={t('install.placeholder')}
            testId="copy-placeholder"
            code={slot}
          />
        )}
        <Forward code={slot ? `${script}\n\n${slot}` : script} />
      </CardContent>
    </Card>
  );
}

function Forward({ code }: Readonly<{ code: string }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const subject = encodeURIComponent(t('install.mailSubject'));
  const body = encodeURIComponent(t('install.mailBody', { code }));
  const { markEmbedded } = useSetupProgress();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">{t('install.forward')}</p>
      <Button asChild size="sm" variant="outline">
        <a
          href={`mailto:?subject=${subject}&body=${body}`}
          onClick={markEmbedded}
          data-testid="bot-install-mail"
        >
          <Mail />
          {t('install.mail')}
        </a>
      </Button>
    </div>
  );
}

function Snippet({
  label,
  code,
  testId,
}: Readonly<{ label: string; code: string; testId: string }>) {
  const { markEmbedded } = useSetupProgress();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <CopyButton
          label={label}
          value={code}
          testId={testId}
          onCopied={markEmbedded}
        />
      </div>
      <code className="block rounded-md bg-muted p-3 text-xs wrap-anywhere select-all">
        {code}
      </code>
    </div>
  );
}
