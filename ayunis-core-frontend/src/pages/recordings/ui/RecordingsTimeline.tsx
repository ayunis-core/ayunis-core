import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import { useMyTeams } from '@/features/permissions';
import { SearchField } from '@/shared/ui/search-field';
import {
  recordingOwnerFilterOptions,
  recordingTimeline,
} from '@/pages/recordings/lib/recording-timeline';
import RecordingCard from './RecordingCard';
import RecordingsOwnerFilter from './RecordingsOwnerFilter';

export default function RecordingsTimeline({
  recordings,
}: Readonly<{ recordings: RecordingResponseDto[] }>) {
  const { t } = useTranslation('recordings');
  const { teams } = useMyTeams();
  const [search, setSearch] = useState('');
  const [ownerKeys, setOwnerKeys] = useState<Set<string>>(new Set());

  const options = useMemo(
    () => recordingOwnerFilterOptions(recordings, teams),
    [recordings, teams],
  );
  // An owner whose last recording was deleted leaves the menu, so it must
  // not keep filtering the list where it can no longer be unchecked.
  const activeOwnerKeys = useMemo(
    () =>
      new Set(
        options.map(({ key }) => key).filter((key) => ownerKeys.has(key)),
      ),
    [options, ownerKeys],
  );
  const visible = useMemo(
    () => recordingTimeline(recordings, { search, ownerKeys: activeOwnerKeys }),
    [recordings, search, activeOwnerKeys],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <SearchField
          leadingIcon
          wrapperClassName="min-w-0 flex-1"
          className="pl-9"
          placeholder={t('list.searchPlaceholder')}
          aria-label={t('list.searchPlaceholder')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          data-testid="recordings-search"
        />
        <RecordingsOwnerFilter
          options={options}
          selected={activeOwnerKeys}
          onSelectedChange={setOwnerKeys}
        />
      </div>
      {visible.length > 0 ? (
        <div className="space-y-3" data-testid="recordings-timeline">
          {visible.map((recording) => (
            <RecordingCard key={recording.id} recording={recording} />
          ))}
        </div>
      ) : (
        <p
          className="py-8 text-center text-sm text-muted-foreground"
          data-testid="recordings-no-results"
        >
          {t('list.noResults')}
        </p>
      )}
    </div>
  );
}
