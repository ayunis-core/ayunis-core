import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import { formatDate } from '@/shared/lib/format-date';
import { ResourceListItem } from './resource-list-item';

export function RecordingListItem({
  recording,
  renderTitle,
  badge,
  actions,
  testId,
}: Readonly<{
  recording: RecordingResponseDto;
  renderTitle: (className: string) => ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  testId?: string;
}>) {
  const { t } = useTranslation('recordings');
  const created = formatDate(recording.createdAt);

  return (
    <ResourceListItem
      testId={testId}
      renderTitle={(className) => (
        <>
          {renderTitle(className)}
          {badge}
        </>
      )}
      description={
        recording.creatorName
          ? t('listItem.createdBy', {
              date: created,
              name: recording.creatorName,
            })
          : t('listItem.created', { date: created })
      }
      actions={actions}
    />
  );
}
