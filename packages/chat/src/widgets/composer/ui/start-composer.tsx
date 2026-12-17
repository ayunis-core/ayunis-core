import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  useModelModeDefaultsControllerGetDefaultSelection,
  useOrgChatSettingsControllerGetChatStartDefaults,
} from '@ayunis/api-client/endpoints';
import type { ModelMode } from '@ayunis/api-client/schemas';
import { createMemoryChatDraftStorage, useChatDraft } from './ChatComposer';
import { resolveSelectedModel } from '#/features/model-presentation/index.ts';
import type { ChatConfig } from '#/shared/config/chat-config.ts';
import { ConfiguredComposer } from './configured-composer';
import type {
  ComposerAnonymousHints,
  ComposerFeatures,
  ComposerModelControl,
  ConfiguredComposerRef,
} from '#/widgets/composer/model/configured-composer-types.ts';
import {
  useComposerEnvironment,
  useComposerModels,
} from '#/widgets/composer/api/composer-data.ts';
import { defaultComposerValue } from '#/widgets/composer/model/new-chat-model.ts';
import {
  useNewChatSources,
  type NewChatSourceFile,
  type NewChatSourceStatus,
} from '#/features/attachments/index.ts';
import type { SendMessageInput } from '#/shared/lib/use-chat-run-lifecycle.ts';

export type NewChatModel = { modelId: string } | { mode: ModelMode };

export interface NewChatSelection {
  readonly model: NewChatModel | null;
  readonly isAnonymous: boolean;
  /** False while the composer could not start a chat, e.g. while gated or loading. */
  readonly canStart: boolean;
}

export interface NewChatStart extends SendMessageInput {
  readonly modelId?: string;
  readonly mode?: ModelMode;
  readonly isAnonymous: boolean;
  readonly sources: readonly NewChatSourceFile[];
  readonly onSourceStatus: (
    sourceId: string,
    status: NewChatSourceStatus,
  ) => void;
}

export interface StartComposerHandle {
  readonly getDraft: () => { text: string; fileNames: string[] };
  readonly setMessage: (message: string) => void;
  readonly sendMessage: (message: string) => void;
  readonly addFiles: (files: File[]) => void;
}

export interface StartComposerProps {
  readonly config: Pick<
    ChatConfig,
    | 'layout'
    | 'drafts'
    | 'acquireMicrophone'
    | 'skills'
    | 'knowledgeBases'
    | 'integrations'
    | 'tourTargets'
  >;
  /** Persists the unsent draft under this key; without it the draft lives only while mounted. */
  readonly draftKey?: string;
  /** A model id or `mode:<mode>` preferred over the user's default, e.g. from a link. */
  readonly initialModel?: string;
  readonly placeholder?: string;
  readonly autoFocus?: boolean;
  readonly modelPicker?: boolean;
  readonly voiceInput?: boolean;
  readonly anonymousHints?: ComposerAnonymousHints;
  /** A start is in flight. */
  readonly busy: boolean;
  readonly onStart: (start: NewChatStart, accepted: () => void) => void;
  readonly onStop: () => void;
  readonly onSelectionChange?: (selection: NewChatSelection) => void;
}

function useModelChoice(preferred: string | undefined) {
  const [picked, setPicked] = useState<{
    readonly preferred: string | undefined;
    readonly value: string;
  }>();
  // A changed default (e.g. after an admin changed it) replaces an earlier pick.
  const value =
    picked && picked.preferred === preferred ? picked.value : preferred;
  return {
    value,
    pick: (next: string) => setPicked({ preferred, value: next }),
  };
}

function useAnonymousChoice() {
  const startDefaults = useOrgChatSettingsControllerGetChatStartDefaults();
  const [choice, setChoice] = useState<boolean>();
  return {
    isAnonymous: choice ?? startDefaults.data?.anonymousModeByDefault ?? false,
    pending: startDefaults.isPending,
    choose: setChoice,
  };
}

function useNewChatModel(
  initialModel: string | undefined,
  isAnonymous: boolean,
) {
  const models = useComposerModels();
  const defaults = useModelModeDefaultsControllerGetDefaultSelection();
  const choice = useModelChoice(
    initialModel ?? defaultComposerValue(defaults.data, models.models),
  );
  const resolved = resolveSelectedModel(
    choice.value,
    models.models,
    models.resolutions,
    isAnonymous,
    defaults.data ?? undefined,
  );
  // A pick made before the default arrives would be replaced by it.
  const awaitingDefault = initialModel === undefined && defaults.isPending;
  const control: ComposerModelControl = {
    models: models.models,
    resolutions: models.resolutions,
    value: choice.value,
    placeholder: models.placeholder,
    disabled: models.unavailable || awaitingDefault,
    locked: false,
    onChange: choice.pick,
  };
  return {
    control,
    resolved,
    // A failed models request leaves the default model to start with.
    pending: models.loading || awaitingDefault,
  };
}

function useNewChatComposer(props: StartComposerProps) {
  const environment = useComposerEnvironment();
  const anonymous = useAnonymousChoice();
  const { control, resolved, pending } = useNewChatModel(
    props.initialModel,
    anonymous.isAnonymous,
  );
  const sources = useNewChatSources();
  const ready = !pending && !anonymous.pending && !environment.academyGated;
  const canStart = ready && Boolean(resolved.modelId);
  const features: ComposerFeatures = {
    model: control,
    hideModel: props.modelPicker === false,
    anonymous: {
      isAnonymous: anonymous.isAnonymous,
      isEnforced: resolved.isAnonymousEnforced,
      disabled: anonymous.pending,
      onChange: anonymous.choose,
      hints: props.anonymousHints,
    },
    sources: sources.items,
    removeSource: sources.remove,
    uploadFiles: environment.documents ? sources.add : undefined,
    imageAttachments: Boolean(resolved.model?.canVision),
    voice: environment.voice && props.voiceInput !== false,
    sendDisabled: !canStart,
  };
  return {
    features,
    sources,
    modelId: resolved.modelId,
    mode: resolved.mode,
    isAnonymous: resolved.isAnonymousEnforced || anonymous.isAnonymous,
    canStart,
  };
}

function chatModel(
  modelId: string | undefined,
  mode: ModelMode | null,
): NewChatModel | null {
  if (!modelId) return null;
  return mode ? { mode } : { modelId };
}

function useSelectionReport(
  {
    modelId,
    mode,
    isAnonymous,
    canStart,
  }: ReturnType<typeof useNewChatComposer>,
  onSelectionChange: StartComposerProps['onSelectionChange'],
) {
  const report = useRef(onSelectionChange);
  useEffect(() => {
    report.current = onSelectionChange;
  });
  useEffect(() => {
    report.current?.({
      model: chatModel(modelId, mode),
      isAnonymous,
      canStart,
    });
  }, [modelId, mode, isAnonymous, canStart]);
}

function draftFileNames(
  files: readonly NewChatSourceFile[],
  composer: ConfiguredComposerRef | null,
) {
  return [
    ...files.map(({ name }) => name),
    ...(composer?.getImageNames() ?? []),
  ];
}

/** The composer of a chat that doesn't exist yet; its owner starts the chat. */
export const StartComposer = forwardRef<
  StartComposerHandle,
  StartComposerProps
>(function StartComposer(props, ref) {
  const [memoryDrafts] = useState(createMemoryChatDraftStorage);
  const draft = useChatDraft(
    props.draftKey,
    props.config.drafts ?? memoryDrafts,
  );
  const chat = useNewChatComposer(props);
  const composerRef = useRef<ConfiguredComposerRef>(null);
  useSelectionReport(chat, props.onSelectionChange);
  useImperativeHandle(ref, () => ({
    getDraft: () => ({
      text: draft.message,
      fileNames: draftFileNames(chat.sources.files, composerRef.current),
    }),
    setMessage: draft.setMessage,
    sendMessage: (message) => composerRef.current?.sendMessage(message),
    addFiles: chat.sources.add,
  }));
  return (
    <ConfiguredComposer
      ref={composerRef}
      config={props.config}
      features={chat.features}
      threadId={props.draftKey ?? 'new-chat'}
      draft={draft}
      placeholder={props.placeholder}
      autoFocus={props.autoFocus}
      isSubmitting={props.busy}
      isStreaming={false}
      isCheckingForRun={false}
      onSend={(input, accepted) =>
        props.onStart(
          {
            ...input,
            ...chatModel(chat.modelId, chat.mode),
            isAnonymous: chat.isAnonymous,
            sources: chat.sources.files,
            onSourceStatus: chat.sources.setStatus,
          },
          accepted,
        )
      }
      onStop={() => {
        props.onStop();
        chat.sources.resetStatus();
      }}
    />
  );
});
