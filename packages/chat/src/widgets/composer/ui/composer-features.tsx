import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { Button } from '@ayunis/ui/components/button';
import { Loader2, Mic } from 'lucide-react';
import { cn } from '@ayunis/ui/lib/cn';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { AttachmentMenu } from './composer-toolbar';
import { useComposerAttachmentSelection } from '#/features/attachments/index.ts';
import { useVoiceRecording } from './ChatComposer';
import { useChatAction } from '#/widgets/composer/lib/use-chat-action.ts';
import { showError } from '#/shared/lib/chat-toasts.ts';
import { useChatClient, type ChatClient } from '#/engine/index.ts';

const TRANSCRIPTION_TIMEOUT_MS = 30_000;

export function AttachmentFields({
  className,
  disabled,
  closeMenu,
  images,
  upload,
  onImages,
  menuActions,
}: Readonly<{
  className?: string;
  disabled: boolean;
  closeMenu: boolean;
  images: boolean;
  upload?: (files: File[]) => void;
  onImages: (files: File[]) => void;
  menuActions?: ReactNode;
}>) {
  const onFiles = upload
    ? (files: File[]) => {
        if (files.length) upload(files);
      }
    : undefined;
  const selectFiles = useComposerAttachmentSelection({
    onImages: images ? onImages : undefined,
    onFiles,
    onError: (error) => showError(error.message),
  });

  return (
    <AttachmentMenu
      className={className}
      disabled={disabled}
      closeMenu={closeMenu}
      onFiles={onFiles || images ? selectFiles : undefined}
      onAudio={onFiles}
      accept={onFiles ? undefined : 'image/*'}
      menuActions={menuActions}
    />
  );
}

async function transcribe(
  client: ChatClient,
  audio: Blob,
  filename: string,
  signal: AbortSignal,
) {
  const { text } = await client.transcribe(
    new File([audio], filename, { type: audio.type }),
    AbortSignal.any([signal, AbortSignal.timeout(TRANSCRIPTION_TIMEOUT_MS)]),
  );
  return text;
}

/** Device access a host may supply; `null` ends the attempt without recording. */
export type MicrophoneAcquirer = (
  signal: AbortSignal,
) => Promise<MediaStream | null>;

export function VoiceField({
  className,
  onTranscript,
  acquireMicrophone,
}: Readonly<{
  className?: string;
  onTranscript: (text: string) => void;
  acquireMicrophone?: MicrophoneAcquirer;
}>) {
  const { t } = useTranslation('common');
  const client = useChatClient();
  const action = useChatAction();
  const voice = useVoiceRecording(
    onTranscript,
    (key) => showError(t(key)),
    async (audio, filename) => {
      let text: string | null = null;
      await action.run(async (signal) => {
        text = await transcribe(client, audio, filename, signal);
      });
      return text;
    },
    acquireMicrophone,
  );
  if (!voice.isSupported) return null;
  const { isRecording: recording, isStarting, isTranscribing } = voice;
  const busy = isStarting || isTranscribing;
  function toggle() {
    if (recording) voice.stopRecording();
    else void voice.startRecording();
  }
  return (
    <ToolbarMicrophone
      className={className}
      recording={recording}
      busy={busy}
      toggle={toggle}
    />
  );
}

function ToolbarMicrophone({
  className,
  recording,
  busy,
  toggle,
}: Readonly<{
  className?: string;
  recording: boolean;
  busy: boolean;
  toggle: () => void;
}>) {
  const { t } = useTranslation('common');
  const idleLabel = recording
    ? 'chatInput.microphoneRecording'
    : 'chatInput.microphoneTooltip';
  const label = t(busy ? 'chatInput.transcribing' : idleLabel);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div>
          <Button
            type="button"
            variant={recording ? 'destructive' : 'outline'}
            size="icon"
            className={cn(
              'rounded-full',
              recording && 'animate-pulse',
              className,
            )}
            aria-label={label}
            data-testid="chat-input-microphone"
            data-recording={recording}
            onClick={toggle}
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
        </div>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
