import { useTranslation } from 'react-i18next';
import type { EnvironmentResponseDto } from '@ayunis/api-client';
import { cn } from '@ayunis/ui/lib/cn';
import { formatDateTime } from '@/shared/lib/format-date';

type Status = 'online' | 'offline' | 'never';

function statusOf(environment: EnvironmentResponseDto): Status {
  if (environment.online) return 'online';
  return environment.lastSeenAt ? 'offline' : 'never';
}

export function EnvironmentStatus({
  environment,
}: Readonly<{ environment: EnvironmentResponseDto }>) {
  const { t } = useTranslation('admin-settings-environments');
  const status = statusOf(environment);
  const label = {
    online: t('detail.online'),
    offline: t('detail.offline', {
      date: formatDateTime(environment.lastSeenAt ?? ''),
    }),
    never: t('detail.neverConnected'),
  }[status];

  return (
    <p
      className="flex items-center gap-2"
      data-testid="environment-connection-status"
      data-status={status}
    >
      <span
        aria-hidden
        className={cn(
          'size-2 shrink-0 rounded-full',
          status === 'online' ? 'bg-brand' : 'bg-muted-foreground/40',
        )}
      />
      {label}
    </p>
  );
}
