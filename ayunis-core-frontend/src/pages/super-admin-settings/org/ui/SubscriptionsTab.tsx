import { useSubscriptionReadOnly } from '@/pages/super-admin-settings/org/lib/useSubscriptionReadOnly';
import ExternalSubscriptionNotice from './ExternalSubscriptionNotice';
import type { SubscriptionResponseDto } from '@ayunis/api-client';
import { SubscriptionResponseDtoType } from '@ayunis/api-client';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import { Alert, AlertDescription } from '@ayunis/ui/components/alert';
import { ClockIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LicenseSeatsSection from './LicenseSeatsSection';
import CreditBudgetSection from './CreditBudgetSection';
import BillingInfoSection from './BillingInfoSection';
import SubscriptionCancellationSection from './SubscriptionCancellationSection';
import ChangeSubscriptionDialog from './ChangeSubscriptionDialog';
import NoSubscriptionSection from './NoSubscriptionSection';
import SubscriptionHistorySection from './SubscriptionHistorySection';
import CreditRateSection from './CreditRateSection';
import type { SubscriptionHistoryItem } from '@/pages/super-admin-settings/org/model/types';

interface SubscriptionsTabProps {
  orgId: string;
  subscription: SubscriptionResponseDto | null;
  subscriptionHistory: SubscriptionHistoryItem[];
  activeSubscriptionCount: number;
}

// The credit rate is not part of the subscription: it stays editable when Fynn
// manages the subscription.
export default function SubscriptionsTab(
  props: Readonly<SubscriptionsTabProps>,
) {
  return (
    <div className="space-y-4">
      <SubscriptionDetails {...props} />
      <CreditRateSection orgId={props.orgId} />
    </div>
  );
}

function SubscriptionDetails({
  orgId,
  subscription,
  subscriptionHistory,
  activeSubscriptionCount,
}: Readonly<SubscriptionsTabProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const readOnly = useSubscriptionReadOnly();

  if (!subscription) {
    return (
      <div className="space-y-4" data-testid="subscription-readonly-details">
        {readOnly && <ExternalSubscriptionNotice />}
        <NoSubscriptionSection orgId={orgId} readOnly={readOnly} />
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="subscription-readonly-details">
      {readOnly && <ExternalSubscriptionNotice />}
      {!readOnly && (
        <div className="flex justify-end">
          <ChangeSubscriptionDialog
            orgId={orgId}
            trigger={
              <Button variant="outline" data-testid="subscription-change">
                {t('changeSubscriptionDialog.changeButton')}
              </Button>
            }
          />
        </div>
      )}
      {new Date(subscription.startsAt) > new Date() && (
        <Alert>
          <ClockIcon className="h-4 w-4" />
          <AlertDescription className="flex items-center gap-2">
            <Badge variant="outline">{t('subscription.scheduled')}</Badge>
            {t('subscription.scheduledDescription', {
              date: new Date(subscription.startsAt).toLocaleDateString(),
            })}
          </AlertDescription>
        </Alert>
      )}
      {subscription.type === SubscriptionResponseDtoType.SEAT_BASED && (
        <LicenseSeatsSection
          subscription={subscription}
          orgId={orgId}
          readOnly={readOnly}
        />
      )}
      {subscription.type === SubscriptionResponseDtoType.USAGE_BASED &&
        subscription.monthlyCredits !== undefined && (
          <CreditBudgetSection
            readOnly={readOnly}
            orgId={orgId}
            monthlyCredits={subscription.monthlyCredits ?? 0}
          />
        )}
      <BillingInfoSection
        subscription={subscription}
        orgId={orgId}
        readOnly={readOnly}
      />
      <SubscriptionCancellationSection
        readOnly={readOnly}
        subscription={subscription}
        orgId={orgId}
      />
      <SubscriptionHistorySection
        readOnly={readOnly}
        orgId={orgId}
        subscriptions={subscriptionHistory}
        activeCount={activeSubscriptionCount}
      />
    </div>
  );
}
