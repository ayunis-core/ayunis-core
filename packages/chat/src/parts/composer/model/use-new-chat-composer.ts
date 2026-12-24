import { useState } from 'react';
import type { ModelMode } from '@ayunis/api-client/schemas';
import { useSessionData } from '#/engine/index.ts';
import { useNewChatSources } from '#/features/attachments/index.ts';
import { resolveSelectedModel } from '#/features/model-presentation/index.ts';
import {
  defaultComposerValue,
  useComposerEnvironment,
  useComposerModels,
  type ComposerFeatures,
  type ComposerModelControl,
} from '#/widgets/composer/index.ts';
import type { NewChatModel } from './new-chat-link';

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
  const startDefaults = useSessionData('chatStartDefaults');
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
  const defaults = useSessionData('defaultModelSelection');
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

export function chatModel(
  modelId: string | undefined,
  mode: ModelMode | null,
): NewChatModel | null {
  if (!modelId) return null;
  return mode ? { mode } : { modelId };
}

/**
 * The composer of a chat that doesn't exist yet: the user picks its model
 * and anonymous mode, and files wait until the chat is created.
 */
export function useNewChatComposer(initialModel: string | undefined) {
  const environment = useComposerEnvironment();
  const anonymous = useAnonymousChoice();
  const { control, resolved, pending } = useNewChatModel(
    initialModel,
    anonymous.isAnonymous,
  );
  const sources = useNewChatSources();
  const ready = !pending && !anonymous.pending && !environment.academyGated;
  const canStart = ready && Boolean(resolved.modelId);
  const features: ComposerFeatures = {
    model: control,
    anonymous: {
      isAnonymous: anonymous.isAnonymous,
      isEnforced: resolved.isAnonymousEnforced,
      disabled: anonymous.pending,
      onChange: anonymous.choose,
    },
    sources: sources.items,
    removeSource: sources.remove,
    uploadFiles: environment.documents ? sources.add : undefined,
    imageAttachments: Boolean(resolved.model?.canVision),
    voice: environment.voice,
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
