import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import { useTranslation } from 'react-i18next';
import type { SuperAdminTrialResponseDto } from '@ayunis/api-client';
import { format } from 'date-fns';
import UpdateTrialDialog from './UpdateTrialDialog';

interface TrialSectionProps {
  trial: SuperAdminTrialResponseDto;
  orgId: string;
}

export default function TrialSection({
  trial,
  orgId,
}: Readonly<TrialSectionProps>) {
  const { t, i18n } = useTranslation('super-admin-settings-org');
  const formatCredits = (value: number) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 }).format(
      value,
    );

  const usagePercentage =
    trial.creditAllowance > 0
      ? (trial.creditsUsed / trial.creditAllowance) * 100
      : 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {t('trial.title')}
          {trial.endedBySubscription && (
            <Badge variant="outline" data-testid="trial-ended-by-subscription">
              {t('trial.ended')}
            </Badge>
          )}
        </CardTitle>
        {trial.endedBySubscription && (
          <CardDescription>{t('trial.endedBySubscription')}</CardDescription>
        )}
        <CardAction>
          <UpdateTrialDialog
            trial={trial}
            orgId={orgId}
            trigger={
              <Button variant="outline" size="sm">
                {t('trial.updateAction')}
              </Button>
            }
          />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {t('trial.creditsUsed')}
            </p>
            <p className="text-2xl font-bold" data-testid="trial-credits-used">
              {formatCredits(trial.creditsUsed)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {t('trial.creditAllowance')}
            </p>
            <p
              className="text-2xl font-bold"
              data-testid="trial-credit-allowance"
            >
              {formatCredits(trial.creditAllowance)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {t('trial.creditsRemaining')}
            </p>
            <p
              className="text-2xl font-bold"
              data-testid="trial-credits-remaining"
            >
              {formatCredits(trial.creditsRemaining)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {t('trial.usagePercentage')}
            </p>
            <p className="text-2xl font-bold">{usagePercentage.toFixed(1)}%</p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {t('trial.usageProgress')}
            </span>
            <span className="font-medium">
              {formatCredits(trial.creditsUsed)} /{' '}
              {formatCredits(trial.creditAllowance)}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${Math.min(usagePercentage, 100)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-4 border-t">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {t('trial.createdAt')}
            </p>
            <p className="text-sm">
              {format(new Date(trial.createdAt), 'PPpp')}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {t('trial.updatedAt')}
            </p>
            <p className="text-sm">
              {format(new Date(trial.updatedAt), 'PPpp')}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
