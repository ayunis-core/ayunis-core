import { useLayoutEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useModelsControllerGetPermittedLanguageModels } from '@ayunis/api-client/endpoints';
import type { ClientToolDispatch } from '@ayunis/chat/runs';
import {
  createClientToolRegistry,
  type ClientToolRegistration,
} from '@ayunis/chat/tool-cards';
import { useTheme } from '@/features/theme';
import type { Thread } from '@/pages/chat/model/openapi';
import type {
  ArtifactCheckContext,
  ArtifactCheckOutcome,
} from '@/widgets/jsx-artifact-renderer';

const CHECK_ARTIFACT_TOOL = 'check_artifact';

const checkArtifactTools = createClientToolRegistry<
  ArtifactCheckContext,
  ArtifactCheckOutcome
>({
  [CHECK_ARTIFACT_TOOL]: {
    // Loaded on first use, like the panel that renders the preview.
    execute: async ({ params }, context) => {
      const { checkArtifact } = await import('@/pages/chat/lib/check-artifact');
      return checkArtifact(params, context);
    },
  },
});

/**
 * A screenshot goes only to a model that can view images, and never from an
 * anonymous chat: images bypass anonymization.
 */
function useScreenshotAllowed(thread: Thread): boolean {
  const { data: models } = useModelsControllerGetPermittedLanguageModels();
  const model = thread.modelId
    ? models?.find(({ modelId }) => modelId === thread.modelId)
    : models?.find(({ id }) => id === thread.permittedModelId);
  return !thread.isAnonymous && model?.canVision === true;
}

/** Runs the model's `check_artifact` calls in this browser. */
export function useCheckArtifactTool(
  thread: Thread,
): ClientToolDispatch<
  ArtifactCheckContext,
  ArtifactCheckOutcome,
  ClientToolRegistration<ArtifactCheckContext, ArtifactCheckOutcome>
> {
  const { i18n } = useTranslation();
  const { resolvedTheme } = useTheme();
  const screenshot = useScreenshotAllowed(thread);
  const context = useRef({
    colorScheme: resolvedTheme,
    language: i18n.resolvedLanguage ?? i18n.language,
    screenshot,
  });
  useLayoutEffect(() => {
    context.current = {
      colorScheme: resolvedTheme,
      language: i18n.resolvedLanguage ?? i18n.language,
      screenshot,
    };
  }, [resolvedTheme, i18n.resolvedLanguage, i18n.language, screenshot]);

  return useMemo(
    () => ({
      registry: checkArtifactTools,
      async invoke(execute, call, signal) {
        const outcome = await execute(call, { ...context.current, signal });
        return outcome.screenshots.length > 0
          ? { result: outcome.result, images: outcome.screenshots }
          : outcome.result;
      },
    }),
    [],
  );
}
