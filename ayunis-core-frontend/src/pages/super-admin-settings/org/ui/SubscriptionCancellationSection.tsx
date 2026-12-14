import type { SubscriptionResponseDto } from '@ayunis/api-client';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import { ClockIcon } from 'lucide-react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { SubscriptionCancellationSection as SharedSubscriptionCancellationSection } from '@/widgets/subscription-cancellation-section';
import useSuperAdminSubscriptionCancel from '@/pages/super-admin-settings/org/api/useSuperAdminSubscriptionCancel';
import useSuperAdminSubscriptionUncancel from '@/pages/super-admin-settings/org/api/useSuperAdminSubscriptionUncancel';
import {
  cancellationAccessEnd,
  cancelledSubscriptionState,
  lastAccessDay,
  type CancelledSubscriptionState,
} from '@/pages/super-admin-settings/org/lib/subscription-cancellation';
import {
  toCalendarDateKey,
  utcDateToLocal,
} from '@/pages/super-admin-settings/org/lib/subscription-start-date';
import SubscriptionStartDateUpdateDialog from './SubscriptionStartDateUpdateDialog';

interface SubscriptionCancellationSectionProps {
  subscription: SubscriptionResponseDto;
  orgId: string;
  readOnly?: boolean;
}

function formatDate(value: string): string {
  return utcDateToLocal(value).toLocaleDateString();
}

function cancelDescription(
  t: TFunction,
  isScheduled: boolean,
  accessEnd: Date | null,
): string | undefined {
  if (isScheduled) return t('subscription.cancelDescriptionScheduled');
  if (!accessEnd) return undefined;
  return t('subscription.cancelDescriptionRunning', {
    date: lastAccessDay(accessEnd).toLocaleDateString(),
  });
}

function cancelledStatus(
  t: TFunction,
  state: CancelledSubscriptionState,
  lastDay: string | null,
): string {
  if (state === 'scheduled') return t('subscription.cancelledWillNotStart');
  if (state === 'never-started') return t('subscription.cancelledNeverStarted');
  if (!lastDay) return t('subscription.reactivateAnytime');
  return state === 'ended'
    ? t('subscription.cancelledEndedOn', { date: lastDay })
    : t('subscription.cancelledRunsUntil', { date: lastDay });
}

export default function SubscriptionCancellationSection({
  subscription,
  orgId,
  readOnly = false,
}: Readonly<SubscriptionCancellationSectionProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { cancelSubscription } = useSuperAdminSubscriptionCancel(orgId);
  const { uncancelSubscription } = useSuperAdminSubscriptionUncancel(orgId);

  const now = new Date();
  const isScheduled = new Date(subscription.startsAt) > now;
  const accessEndAfterCancel = cancellationAccessEnd(subscription, now);
  const cancelledState = cancelledSubscriptionState(subscription, now);
  const storedLastAccessDay = subscription.endsAt
    ? lastAccessDay(subscription.endsAt).toLocaleDateString()
    : null;
  const startsAtFormatted = formatDate(subscription.startsAt);
  const nextRenewalDateFormatted = subscription.nextRenewalDate
    ? formatDate(subscription.nextRenewalDate)
    : null;
  const showNextRenewalDate =
    subscription.nextRenewalDate &&
    (!isScheduled ||
      toCalendarDateKey(subscription.startsAt) !==
        toCalendarDateKey(subscription.nextRenewalDate));

  return (
    <SharedSubscriptionCancellationSection
      readOnly={readOnly}
      subscription={subscription}
      actions={{ cancelSubscription, uncancelSubscription }}
      t={t}
      cancelDescription={cancelDescription(
        t,
        isScheduled,
        accessEndAfterCancel,
      )}
      canReactivate={
        cancelledState === 'scheduled' || cancelledState === 'running'
      }
      cancelledContent={
        <p
          data-testid="subscription-cancelled-status"
          className="text-sm text-muted-foreground"
        >
          {cancelledStatus(t, cancelledState, storedLastAccessDay)}
        </p>
      }
      renderStatusBadge={(currentSubscription) => {
        // eslint-disable-next-line eqeqeq -- intentional loose equality to catch both null and undefined from the API
        if (currentSubscription.cancelledAt != null) {
          return (
            <Badge variant="destructive">{t('subscription.cancelled')}</Badge>
          );
        }

        if (new Date(currentSubscription.startsAt) > new Date()) {
          return <Badge variant="outline">{t('subscription.scheduled')}</Badge>;
        }

        return <Badge variant="secondary">{t('subscription.active')}</Badge>;
      }}
      renderActiveActions={(cancelButton) => (
        <div className="flex items-center gap-2">
          <SubscriptionStartDateUpdateDialog
            orgId={orgId}
            subscription={subscription}
            trigger={
              <Button size="sm" variant="outline">
                {t('subscription.edit')}
              </Button>
            }
          />
          {cancelButton}
        </div>
      )}
      activeContent={
        <div className="space-y-2">
          {isScheduled && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <ClockIcon className="h-4 w-4" />
              {t('subscription.scheduledDescription', {
                date: startsAtFormatted,
              })}
            </p>
          )}
          {subscription.endsAt && (
            <p
              data-testid="subscription-access-end"
              className="text-sm text-muted-foreground"
            >
              {t('subscription.endsAt', {
                date: new Date(subscription.endsAt).toLocaleDateString(),
              })}
            </p>
          )}
          {showNextRenewalDate && (
            <p className="text-sm text-muted-foreground">
              {t('subscription.nextRenewalDate', {
                date: nextRenewalDateFormatted,
              })}
            </p>
          )}
        </div>
      }
    />
  );
}
