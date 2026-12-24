import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { ModelSelector } from '#/features/model-presentation/index.ts';
import {
  AnonymousButton,
  AttachmentFields,
  ToolbarSendButton,
  VoiceField,
  type MicrophoneAcquirer,
} from '#/widgets/composer/index.ts';
import { useComposerScope } from '#/parts/composer/model/composer-scope.ts';

interface PartProps {
  readonly className?: string;
}

/**
 * The menu that attaches files and images to the message. It offers files
 * only when the session may upload documents and images only when the
 * model can read them; `children` add the surface's own menu items.
 */
export function AddAttachment({
  className,
  children,
}: PartProps & { readonly children?: ReactNode }) {
  const scope = useComposerScope();
  return (
    <AttachmentFields
      className={className}
      disabled={scope.isSubmitting}
      closeMenu={scope.isSubmitting || scope.isStreaming}
      upload={scope.features.uploadFiles}
      images={scope.features.imageAttachments}
      onImages={scope.attachImages}
      menuActions={children || null}
    />
  );
}

/** Turns anonymous mode on or off; fixed in an existing chat or when the model enforces it. */
export function Anonymous({ className }: PartProps) {
  const { anonymous } = useComposerScope().features;
  return (
    <AnonymousButton
      className={className}
      isAnonymous={anonymous.isAnonymous}
      onAnonymousChange={anonymous.onChange}
      isDisabled={anonymous.disabled}
      isEnforced={anonymous.isEnforced}
    />
  );
}

/**
 * The model or mode the message runs on. An existing chat's is fixed and
 * says so. `modelList="submenu"` keeps the models under "More models" at
 * any width, as a narrow pane needs; by default a phone lists them inline.
 */
export function ModelPicker({
  className,
  modelList = 'responsive',
}: PartProps & { readonly modelList?: 'responsive' | 'submenu' }) {
  const { t } = useTranslation('common');
  const { model, anonymous } = useComposerScope().features;
  const selector = (
    <ModelSelector
      className={className}
      models={model.models}
      resolutions={model.resolutions}
      modelListPresentation={modelList}
      placeholder={model.placeholder}
      isDisabled={model.disabled}
      isAnonymous={anonymous.isAnonymous}
      selectedModelId={model.value}
      onModelChange={model.onChange}
    />
  );
  if (!model.locked) return selector;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div data-locked>{selector}</div>
        </TooltipTrigger>
        <TooltipContent>
          {t('chatInput.modelChangeDisabledTooltip')}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Dictates into the message; nothing when the session has no voice input. */
export function Voice({
  className,
  acquireMicrophone,
}: PartProps & {
  /** The host's microphone access; the browser's by default. */
  readonly acquireMicrophone?: MicrophoneAcquirer;
}) {
  const { features, dictate } = useComposerScope();
  if (!features.voice) return null;
  return (
    <VoiceField
      className={className}
      acquireMicrophone={acquireMicrophone}
      onTranscript={dictate}
    />
  );
}

/** Sends the message, or stops the answer or the start in flight. */
export function Send({ className }: PartProps) {
  const scope = useComposerScope();
  return (
    <ToolbarSendButton
      className={className}
      isStreaming={scope.state !== 'idle'}
      canSend={scope.canSend}
      submit={() => scope.submit()}
      onStop={scope.onStop}
    />
  );
}
