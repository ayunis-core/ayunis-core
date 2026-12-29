import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyRound } from 'lucide-react';
import type { EnvironmentResponseDto } from '@ayunis/api-client';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import {
  EnvironmentSetupTokenDialog,
  type IssuedSetupToken,
} from '@/widgets/environment-setup-token-dialog';
import { formatDate } from '@/shared/lib/format-date';
import { useIssueEnvironmentSetupToken } from '@/pages/admin-settings/environment-detail/api/useIssueEnvironmentSetupToken';

function formatDateTime(date: string): string {
  return new Date(date).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function useSetupTokenLine(environment: EnvironmentResponseDto): string {
  const { t } = useTranslation('admin-settings-environments');
  switch (environment.setupTokenStatus) {
    case 'active':
      return t('detail.tokenActive', {
        date: formatDateTime(environment.setupTokenExpiresAt ?? ''),
      });
    case 'expired':
      return t('detail.tokenExpired');
    case 'none':
      return t('detail.tokenNone');
  }
}

function ConnectionStatus({
  environment,
}: Readonly<{ environment: EnvironmentResponseDto }>) {
  const { t } = useTranslation('admin-settings-environments');
  const tokenLine = useSetupTokenLine(environment);
  return (
    <CardContent className="space-y-1 text-sm">
      <p data-testid="environment-connection-status">
        {environment.lastSeenAt
          ? t('detail.lastConnected', {
              date: formatDate(environment.lastSeenAt),
            })
          : t('detail.neverConnected')}
      </p>
      <p
        className="text-muted-foreground"
        data-testid="environment-setup-token-status"
        data-status={environment.setupTokenStatus}
      >
        {tokenLine}
      </p>
    </CardContent>
  );
}

export function EnvironmentConnectionCard({
  environment,
}: Readonly<{ environment: EnvironmentResponseDto }>) {
  const { t } = useTranslation('admin-settings-environments');
  const [issued, setIssued] = useState<IssuedSetupToken | null>(null);
  const { issueSetupToken, isIssuing } = useIssueEnvironmentSetupToken(
    environment.id,
    (result) =>
      setIssued({
        environmentId: result.environment.id,
        setupToken: result.setupToken,
      }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('detail.connection')}</CardTitle>
        <CardAction>
          <Button
            type="button"
            variant="outline"
            onClick={issueSetupToken}
            disabled={isIssuing}
            data-testid="environment-new-setup-token"
          >
            <KeyRound className="h-4 w-4" />
            {t('detail.newToken')}
          </Button>
        </CardAction>
      </CardHeader>
      <ConnectionStatus environment={environment} />
      <EnvironmentSetupTokenDialog
        issued={issued}
        onClose={() => setIssued(null)}
      />
    </Card>
  );
}
