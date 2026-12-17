import { anonymousModeDefaultQueryOptions } from '@/features/anonymous-mode-default';
import { createFileRoute } from '@tanstack/react-router';
import { NewChatPage, NewChatPageNoModelError } from '@/pages/new-chat';
import { BotSetupChat } from '@/pages/admin-settings/chatbots-settings';
import { onboardingStageQueryOptions } from '@/features/onboarding-stage';
import {
  getSubscriptionsControllerHasActiveSubscriptionQueryKey,
  subscriptionsControllerHasActiveSubscription,
  getModelsControllerIsEmbeddingModelEnabledQueryKey,
  modelsControllerIsEmbeddingModelEnabled,
  getModelsControllerGetAvailableLanguageModelsQueryKey,
  modelsControllerGetAvailableLanguageModels,
} from '@ayunis/api-client';
import type { OnboardingStageResponseDto } from '@ayunis/api-client/schemas';
import extractErrorData from '@/shared/api/extract-error-data';
import { z } from 'zod';
import { defaultModelSelectionQueryOptions } from '@/widgets/model-select-options';
import { searchParamString } from '@/shared/lib/search-params';

/**
 * Without any model the page has nothing to chat with, unless the admin's
 * welcome is due: its setup is where the models get enabled.
 */
function handleDefaultModelLoadError(
  error: unknown,
  stage: OnboardingStageResponseDto | undefined,
): null {
  let code: string | undefined;
  try {
    code = extractErrorData(error).code;
  } catch {
    return null;
  }
  if (code === 'NO_DEFAULT_MODEL_FOUND' && !stage?.orgSetup) {
    throw error;
  }
  return null;
}

const queryHasActiveSubscriptionOptions = () => ({
  queryKey: getSubscriptionsControllerHasActiveSubscriptionQueryKey(),
  queryFn: () => subscriptionsControllerHasActiveSubscription(),
});

const queryIsEmbeddingModelEnabledOptions = () => ({
  queryKey: getModelsControllerIsEmbeddingModelEnabledQueryKey(),
  queryFn: () => modelsControllerIsEmbeddingModelEnabled(),
});

const queryAvailableLanguageModelsOptions = () => ({
  queryKey: getModelsControllerGetAvailableLanguageModelsQueryKey(),
  queryFn: () => modelsControllerGetAvailableLanguageModels(),
});

const searchSchema = z.object({
  modelId: searchParamString.optional(),
  prompt: searchParamString.optional(),
  attachmentUrl: searchParamString.optional(),
  workspaceId: searchParamString.optional(),
  botSetup: searchParamString.optional(),
});

export const Route = createFileRoute('/_authenticated/chat/')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { modelId }, context: { queryClient } }) => {
    // A stage the user completed since the last visit must not show again,
    // and a failed request only costs the hint.
    const stage = await queryClient
      .query({ ...onboardingStageQueryOptions(), staleTime: 0 })
      .catch(() => undefined);
    // The composer reads these from the cache; loading them here keeps it
    // from rendering before its defaults are known.
    await queryClient.query(anonymousModeDefaultQueryOptions());
    if (!modelId) {
      await queryClient
        .query(defaultModelSelectionQueryOptions())
        .catch((error: unknown) => handleDefaultModelLoadError(error, stage));
    }
    await queryClient.query(queryIsEmbeddingModelEnabledOptions());
    const { hasActiveSubscription } = await queryClient.query(
      queryHasActiveSubscriptionOptions(),
    );
    // The welcome opens on the setup's model list, so it must be ready.
    if (stage?.orgSetup) {
      await queryClient
        .query(queryAvailableLanguageModelsOptions())
        .catch(() => undefined);
    }
    return { hasActiveSubscription };
  },
  errorComponent: ({ error }) => {
    try {
      const { code } = extractErrorData(error);
      if (code === 'MODEL_NOT_FOUND') {
        return <NewChatPageNoModelError />;
      }
      return <NewChatPageNoModelError />;
    } catch {
      return <NewChatPageNoModelError />;
    }
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { modelId, prompt, attachmentUrl, workspaceId, botSetup } =
    Route.useSearch();
  const { user } = Route.useRouteContext();
  if (botSetup) return <BotSetupChat />;
  return (
    <NewChatPage
      key={workspaceId ?? 'no-workspace'}
      sessionKey={JSON.stringify([user.id, user.orgId])}
      userName={user.name}
      initialModel={modelId}
      initialPrompt={prompt}
      initialAttachmentUrl={attachmentUrl}
      initialWorkspaceId={workspaceId}
    />
  );
}
