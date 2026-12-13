import useRecordingFairUseLimit from '@/pages/super-admin-settings/platform-config/api/useRecordingFairUseLimit';
import useSetRecordingFairUseLimit from '@/pages/super-admin-settings/platform-config/api/useSetRecordingFairUseLimit';
import SingleFairUseLimitCard from './SingleFairUseLimitCard';

// Platform-wide, so it follows server config rather than the super admin's org.
export default function RecordingFairUseSection() {
  const { recordings, available, isLoading, isError } =
    useRecordingFairUseLimit();

  if (!available) return null;

  return (
    <SingleFairUseLimitCard
      translationPrefix="recordingFairUseLimit"
      idPrefix="recording-fair-use"
      current={recordings}
      isLoading={isLoading}
      isError={isError}
      useSetLimit={useSetRecordingFairUseLimit}
    />
  );
}
