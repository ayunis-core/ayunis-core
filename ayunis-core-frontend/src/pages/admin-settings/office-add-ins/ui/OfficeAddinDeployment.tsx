import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { HelpLink } from '@/shared/ui/help-link/HelpLink';

const INTEGRATED_APPS_URL =
  'https://admin.microsoft.com/#/Settings/IntegratedApps';
const DEPLOY_STEPS = ['openAddins', 'deployAddin', 'provideUrl', 'assign'];

export function OfficeAddinDeployment() {
  const { t } = useTranslation('admin-settings-integrations');

  return (
    <Card data-testid="office-add-ins-deployment">
      <CardHeader>
        <CardTitle>{t('integrations.officeAddins.deployment.title')}</CardTitle>
        <CardDescription>
          {t('integrations.officeAddins.deployment.description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button size="sm" asChild>
          <a
            href={INTEGRATED_APPS_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="size-4" />
            {t('integrations.officeAddins.deployment.openIntegratedApps')}
          </a>
        </Button>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          {DEPLOY_STEPS.map((step) => (
            <li key={step}>
              {t(`integrations.officeAddins.deployment.steps.${step}`)}
            </li>
          ))}
        </ol>
        <HelpLink
          path={`integrations/microsoft-office/outlook/#${t('integrations.officeAddins.deployment.steps.guideAnchor')}`}
          label={t('integrations.officeAddins.deployment.steps.outlookGuide')}
        />
      </CardContent>
    </Card>
  );
}
