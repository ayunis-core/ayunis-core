import { useCallback, useState, type ReactNode } from 'react';
import type { RecordingSpeakerDto } from '@ayunis/api-client/schemas';
import { SpeakerProvider, type SpeakerEntry } from '@/widgets/markdown';
import { RenameRecordingSpeakerDialog } from './RenameRecordingSpeakerDialog';

/**
 * Shows the recording's speakers by name in its children (`{{speaker:N}}`
 * tokens and `SpeakerName`); managers rename them from the speaker's card.
 */
export function RecordingSpeakers({
  recordingId,
  speakers,
  canManage,
  children,
}: Readonly<{
  recordingId: string;
  speakers: RecordingSpeakerDto[];
  canManage: boolean;
  children: ReactNode;
}>) {
  const [renaming, setRenaming] = useState<RecordingSpeakerDto | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const requestRename = useCallback(
    ({ number }: SpeakerEntry) => {
      const speaker = speakers.find((entry) => entry.number === number);
      if (!speaker) return;
      setRenaming(speaker);
      setIsRenaming(true);
    },
    [speakers],
  );

  return (
    <SpeakerProvider
      speakers={speakers}
      onEditRequest={canManage ? requestRename : undefined}
    >
      {children}
      {canManage ? (
        <RenameRecordingSpeakerDialog
          recordingId={recordingId}
          speaker={renaming}
          open={isRenaming}
          onClose={() => setIsRenaming(false)}
        />
      ) : null}
    </SpeakerProvider>
  );
}
