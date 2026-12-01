import { useTranslation } from 'react-i18next';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import { ChatStarter, type ChatStarterDefaults } from '@/widgets/chat-starter';

interface RecordingChatStarterProps extends ChatStarterDefaults {
  recording: RecordingResponseDto;
}

/**
 * Starts a chat about the recording. A workspace recording's chat starts in
 * its workspace, the only chats that may refer to it.
 */
export function RecordingChatStarter({
  recording,
  selectedModelId,
}: Readonly<RecordingChatStarterProps>) {
  const { t } = useTranslation('recordings');

  return (
    <div className="mt-auto shrink-0" data-testid="recording-chat-starter">
      <ChatStarter
        origin={{ kind: 'recording', recordingId: recording.id }}
        workspaceId={recording.workspaceId}
        placeholder={t('detail.chatPlaceholder')}
        selectedModelId={selectedModelId}
      />
    </div>
  );
}
