import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  extractErrorData: vi.fn(),
  getDefaultSelection: vi.fn(),
  getOnboardingStage: vi.fn(),
  getChatStartDefaults: vi.fn(),
  hasActiveSubscription: vi.fn(),
  isEmbeddingModelEnabled: vi.fn(),
}));

vi.mock('@/pages/new-chat', () => ({
  NewChatPage: () => null,
  NewChatPageNoModelError: () => null,
}));
vi.mock('@/features/onboarding-stage', () => ({
  onboardingStageQueryOptions: () => ({
    queryKey: ['onboarding-stage'],
    queryFn: mocks.getOnboardingStage,
  }),
}));
vi.mock('@ayunis/api-client', () => ({
  orgChatSettingsControllerGetChatStartDefaults: mocks.getChatStartDefaults,
  getOrgChatSettingsControllerGetChatStartDefaultsQueryKey: () => [
    'chat-start-defaults',
  ],
  getModelsControllerIsEmbeddingModelEnabledQueryKey: () => [
    'embedding-model-enabled',
  ],
  getModelModeDefaultsControllerGetDefaultSelectionQueryKey: () => [
    'default-selection',
  ],
  getModelsControllerGetAvailableLanguageModelsQueryKey: () => [
    'available-language-models',
  ],
  modelsControllerGetAvailableLanguageModels: () => Promise.resolve([]),
  getSubscriptionsControllerHasActiveSubscriptionQueryKey: () => [
    'active-subscription',
  ],
  modelsControllerIsEmbeddingModelEnabled: mocks.isEmbeddingModelEnabled,
  modelModeDefaultsControllerGetDefaultSelection: mocks.getDefaultSelection,
  subscriptionsControllerHasActiveSubscription: mocks.hasActiveSubscription,
}));
vi.mock('@/shared/api/extract-error-data', () => ({
  default: mocks.extractErrorData,
}));

const { Route } = await import('./chat.index');

function appQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
  });
}

async function runLoader(queryClient: QueryClient): Promise<unknown> {
  const loader = Route.options.loader as (args: {
    deps: { modelId?: string };
    context: { queryClient: QueryClient };
  }) => Promise<unknown>;

  return loader({ deps: {}, context: { queryClient } });
}

describe('new chat route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.extractErrorData.mockImplementation((error: unknown) => {
      throw error;
    });
    mocks.getDefaultSelection.mockResolvedValue({
      mode: null,
      permittedModelId: 'sol',
    });
    mocks.getOnboardingStage.mockResolvedValue({
      stage: 'first_skill',
      modelId: null,
    });
    mocks.getChatStartDefaults.mockResolvedValue({
      anonymousModeByDefault: false,
    });
    mocks.hasActiveSubscription.mockResolvedValue({
      hasActiveSubscription: true,
    });
    mocks.isEmbeddingModelEnabled.mockResolvedValue({
      isEmbeddingModelEnabled: true,
    });
  });

  it('loads the current default instead of trusting a fresh cached value', async () => {
    const queryClient = appQueryClient();
    queryClient.setQueryData(['default-selection'], {
      mode: null,
      permittedModelId: 'terra',
    });

    await runLoader(queryClient);

    expect(queryClient.getQueryData(['default-selection'])).toEqual({
      mode: null,
      permittedModelId: 'sol',
    });
    expect(mocks.getDefaultSelection).toHaveBeenCalledOnce();
  });

  it('loads the current onboarding stage so a completed stage shows no hint on the next visit', async () => {
    const queryClient = appQueryClient();
    queryClient.setQueryData(['onboarding-stage'], {
      stage: 'profile',
      modelId: 'sol',
    });

    await runLoader(queryClient);

    expect(queryClient.getQueryData(['onboarding-stage'])).toEqual({
      stage: 'first_skill',
      modelId: null,
    });
  });

  it('opens the new chat when the onboarding stage cannot be loaded', async () => {
    mocks.getOnboardingStage.mockRejectedValue(new Error('offline'));

    await expect(runLoader(appQueryClient())).resolves.toBeDefined();
  });

  it('opens the new chat when the default cannot be loaded', async () => {
    mocks.getDefaultSelection.mockRejectedValue(new Error('offline'));

    await expect(runLoader(appQueryClient())).resolves.toBeDefined();
  });

  it('preserves the no-default-model error for the route error page', async () => {
    const error = new Error('no default model');
    mocks.getDefaultSelection.mockRejectedValue(error);
    mocks.extractErrorData.mockReturnValue({ code: 'NO_DEFAULT_MODEL_FOUND' });

    await expect(runLoader(appQueryClient())).rejects.toBe(error);
  });

  it("opens the welcome without a model while the admin's org setup is due, so they can enable models there", async () => {
    mocks.getDefaultSelection.mockRejectedValue(new Error('no default model'));
    mocks.extractErrorData.mockReturnValue({ code: 'NO_DEFAULT_MODEL_FOUND' });
    mocks.getOnboardingStage.mockResolvedValue({
      stage: 'welcome',
      modelId: null,
      orgSetup: true,
    });

    await expect(runLoader(appQueryClient())).resolves.toBeDefined();
  });

  it('loads the current organization default before opening the composer', async () => {
    const queryClient = appQueryClient();
    queryClient.setQueryData(['chat-start-defaults'], {
      anonymousModeByDefault: false,
    });
    mocks.getChatStartDefaults.mockResolvedValue({
      anonymousModeByDefault: true,
    });
    await runLoader(queryClient);
    expect(queryClient.getQueryData(['chat-start-defaults'])).toEqual({
      anonymousModeByDefault: true,
    });
  });

  it('does not open a new chat with an unverified default when settings cannot be loaded', async () => {
    const error = new Error('settings unavailable');
    mocks.getChatStartDefaults.mockRejectedValue(error);
    await expect(runLoader(appQueryClient())).rejects.toBe(error);
  });
});
