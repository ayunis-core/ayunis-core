import { createAssembleToolUseCase } from 'src/domain/runs/testing/run-capability.fixture';
import { ToolLoaderCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/tool-loader.capability';
import type { PersonalSkill as BackendSkill } from 'src/domain/skills/domain/personal-skill.entity';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import {
  MAX_TOOL_RESULT_LENGTH,
  MockProvider,
  ModelProviderError,
  textTurn,
  toolCallTurn,
} from '@ayunis/agent-runtime';
import type {
  ModelProvider,
  ProviderRequest,
  TokenEstimator,
  Tool as RuntimeTool,
  ToolExecutionContext,
} from '@ayunis/agent-runtime';
import type { ProviderChunk } from '@ayunis/inference';
import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { ContextService } from 'src/common/context/services/context.service';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import type { Message } from 'src/domain/messages/domain/message.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import { ToolResultMessage } from 'src/domain/messages/domain/messages/tool-result-message.entity';
import type { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import { ToolResultMessageContent } from 'src/domain/messages/domain/message-contents/tool-result.message-content.entity';
import type { Tool as BackendTool } from 'src/domain/tools/domain/tool.entity';

import { McpIntegrationTool } from 'src/domain/tools/domain/tools/mcp-integration-tool.entity';
import { BarChartTool } from 'src/domain/tools/domain/tools/bar-chart-tool.entity';
import { CreateDocumentTool } from 'src/domain/tools/domain/tools/create-document-tool.entity';
import { InternetSearchTool } from 'src/domain/tools/domain/tools/internet-search-tool.entity';
import { SendEmailTool } from 'src/domain/tools/domain/tools/send-email-tool.entity';
import { FinishRoutineTool } from 'src/domain/tools/domain/tools/finish-routine-tool.entity';
import { OutlookReadEmailTool } from 'src/domain/tools/domain/tools/outlook/outlook-read-email-tool.entity';
import { OutlookDraftEmailTool } from 'src/domain/tools/domain/tools/outlook/outlook-draft-email-tool.entity';
import { OutlookReadAttachmentTool } from 'src/domain/tools/domain/tools/outlook/outlook-read-attachment-tool.entity';
import { findOpenToolCalls } from 'src/domain/runs/application/util/open-tool-calls.util';
import { MapMessagesToInferenceUseCase } from 'src/domain/messages/application/use-cases/map-messages-to-inference/map-messages-to-inference.use-case';
import { RuntimeHistoryMaterializer as RealRuntimeHistoryMaterializer } from 'src/domain/runs/application/services/agent-runtime/runtime-history-materializer.service';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { GenerateImageTool } from 'src/domain/tools/domain/tools/generate-image-tool.entity';
import { MAX_ANONYMOUS_TOOL_RESULT_LENGTH } from 'src/common/util/tool-result-limits';
import { McpTool } from 'src/domain/mcp/domain/mcp-tool.entity';
import type { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { AddMessageToThreadUseCase } from 'src/domain/threads/application/use-cases/add-message-to-thread/add-message-to-thread.use-case';
import { ThreadMessageAddedEvent } from 'src/domain/threads/application/events/thread-message-added.event';
import type { CreateUserMessageUseCase } from 'src/domain/messages/application/use-cases/create-user-message/create-user-message.use-case';
import type { ResolveModelProviderUseCase } from 'src/domain/models/application/use-cases/resolve-model-provider/resolve-model-provider.use-case';
import type { CreateToolResultMessageUseCase } from 'src/domain/messages/application/use-cases/create-tool-result-message/create-tool-result-message.use-case';
import type { AnonymizeTextForThreadUseCase } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.use-case';
import {
  ThreadPiiMaskAnonymizationError,
  ThreadPiiMaskThreadMissingError,
} from 'src/domain/thread-pii-masks/application/thread-pii-masks.errors';
import {
  AnonymizationFailedError,
  AnonymizationInputTooLongError,
} from 'src/common/anonymization/application/anonymization.errors';
import { ProviderTimeoutError } from 'src/common/errors/provider.errors';
import { aPaidCallFixture } from 'src/iam/quotas/testing/paid-call.fixtures';
import type { CollectCriticalUsageCommand } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.command';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { MessageCleanupService } from 'src/domain/runs/application/services/message-cleanup.service';
import { ThreadRunLock } from 'src/domain/runs/application/services/thread-run-lock.service';
import type { RunTelemetryService } from 'src/domain/runs/application/services/run-telemetry.service';
import { ToolResultCollectorService } from 'src/domain/runs/application/services/tool-result-collector.service';
import { ToolCallConfirmationService } from 'src/domain/runs/application/services/tool-call-confirmation.service';
import { PersonalContextAccessService } from 'src/domain/runs/application/services/personal-context-access.service';
import { RunModelAdmissionService } from 'src/domain/runs/application/services/run-model-admission.service';
import { AnswerRegenerationService } from 'src/domain/runs/application/services/answer-regeneration.service';
import { FeatureFlag } from 'src/config/feature-flag';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/testing/feature-flags.fixtures';
import type { AllowMcpToolUseCase } from 'src/domain/mcp/application/use-cases/allow-mcp-tool/allow-mcp-tool.use-case';
import type { EffectiveRunModelResolverService } from 'src/domain/runs/application/services/effective-run-model-resolver.service';
import type { UnmaskedTermsService } from 'src/domain/runs/application/services/unmasked-terms.service';
import { BackendToolAdapter } from 'src/domain/runs/application/services/agent-runtime/backend-tool.adapter';
import type { ActivateSkillOnThreadUseCase } from 'src/domain/skills/application/use-cases/activate-skill-on-thread/activate-skill-on-thread.use-case';
import type { BuildWorkspaceRunContextUseCase } from 'src/domain/workspaces/application/use-cases/build-workspace-run-context/build-workspace-run-context.use-case';
import type { WorkspaceRunContext } from 'src/domain/workspaces/domain/workspace-run-context.entity';
import { PersistenceHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/persistence-hook.factory';
import { UsageHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/usage-hook.factory';
import { CreditGateHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/credit-gate-hook.factory';
import { ToolUsageHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/tool-usage-hook.factory';
import { ToolUsedEvent } from 'src/domain/runs/application/events/tool-used.event';
import {
  RunAnonymizationUnavailableError,
  RunInvalidInputError,
  RunMaxIterationsReachedError,
  RunNoModelFoundError,
} from 'src/domain/runs/application/runs.errors';
import { RunCapabilityContextFactory } from 'src/domain/runs/application/services/run-capabilities/run-capability-context.factory';
import { createSkillActivationHook } from 'src/domain/runs/application/services/run-capabilities/capabilities/skill-use.capability';
import { RunProfileAssembler } from 'src/domain/runs/application/services/run-profiles/run-profile-assembler.service';
import {
  DONE_WHEN_MODEL_STOPS,
  eager,
  type RunProfile,
} from 'src/domain/runs/application/models/run-profiles/run-profile.model';
import type { RunProfileRegistry } from 'src/domain/runs/application/services/run-profiles/run-profile.registry';
import { ContextBudgetHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-budget-hook.factory';
import { ContextSizeHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-size-hook.factory';
import { ContextCompactionHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-compaction-hook.factory';
import { ConversationSummarizer } from 'src/domain/runs/application/services/conversation-summarizer.service';
import type { RuntimeHistoryMaterializer } from 'src/domain/runs/application/services/agent-runtime/runtime-history-materializer.service';
import { ModelCallObservabilityHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/model-call-observability-hook.factory';
import { InferenceCompletedEvent } from 'src/domain/runs/application/events/inference-completed.event';
import { RuntimeModelRegistry } from 'src/domain/runs/application/services/agent-runtime/runtime-model.registry';
import {
  RunPiiMasksUpdate,
  type RunStreamItem,
} from 'src/domain/runs/domain/run-pii-masks-update.entity';
import {
  RunRegenerateInput,
  RunUserInput,
  RunToolDecisionsInput,
  RunToolResultInput,
  type RunToolCallDecision,
} from 'src/domain/runs/domain/run-input.entity';
import { ToolCallDecision } from 'src/domain/messages/domain/value-objects/tool-call-decision.object';
import { AllowMcpToolCommand } from 'src/domain/mcp/application/use-cases/allow-mcp-tool/allow-mcp-tool.command';
import { McpIntegrationNotFoundError } from 'src/domain/mcp/application/mcp.errors';
import { ExecuteRunCommand } from 'src/domain/runs/application/use-cases/execute-run/execute-run.command';
import { RunContextBudgetExceededError } from 'src/domain/runs/application/runs.errors';
import { ExecuteRunUseCase } from './execute-run.use-case';
import { RunAssemblyService } from 'src/domain/runs/application/services/run-assembly.service';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';
import type { GetFreeFallbackModelUseCase } from 'src/domain/models/application/use-cases/get-free-fallback-model/get-free-fallback-model.use-case';
import type { GetFreeFallbackModelQuery } from 'src/domain/models/application/use-cases/get-free-fallback-model/get-free-fallback-model.query';
import type { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { RunFairUseNotice } from 'src/domain/runs/domain/run-fair-use-notice';
import { UNANSWERED_TOOL_CALL_RESULT } from 'src/domain/messages/application/util/pair-tool-results.util';

const threadId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
const userId = '223e4567-e89b-12d3-a456-426614174000' as UUID;
const orgId = '323e4567-e89b-12d3-a456-426614174000' as UUID;

function chatUsage(expected: {
  model?: LanguageModel;
  inputTokens?: number;
  outputTokens?: number;
  mode: ModelMode | null;
}): CollectCriticalUsageCommand {
  return expect.objectContaining({
    organizationId: orgId,
    attribution: Attribution.user(userId),
    category: UsageCategory.CHAT,
    consumption: expect.objectContaining({
      ...(expected.model
        ? {
            providerModel: new ProviderModel(
              expected.model.provider,
              expected.model.name,
            ),
          }
        : {}),
      ...(expected.inputTokens === undefined
        ? {}
        : {
            inputTokens: expected.inputTokens,
            outputTokens: expected.outputTokens,
          }),
    }) as unknown,
    requestId: expect.any(String) as unknown,
    mode: expected.mode,
    executionPath: 'agent_runtime',
  }) as CollectCriticalUsageCommand;
}
const integrationId = '423e4567-e89b-12d3-a456-426614174000' as UUID;
const CONFIGURED_CONTEXT_WINDOW_SIZE = 750_000;
interface Harness {
  useCase: ExecuteRunUseCase;
  findThread: jest.Mock;
  save: jest.Mock;
  collectUsage: jest.Mock;
  fairUse: jest.Mock;
  getFreeFallback: jest.Mock;
  ensureCreditsAvailable: jest.Mock;
  cleanup: jest.Mock;
  createToolResult: jest.Mock;
  createSeedToolResult: jest.Mock;
  emitAsync: jest.Mock;
  anonymize: jest.Mock;
  activateSkillOnThread: jest.Mock;
  workspaceContextFetch: jest.Mock;
  profileContribute: jest.Mock;
  resolveProfile: jest.Mock;
  createUser: jest.Mock;
  provider: MockProvider;
  providerSignal: () => AbortSignal | undefined;
  countTokens: jest.Mock;
  countTools: jest.Mock;
  trackRun: jest.Mock;
  trackedError: () => unknown;
  resolveModelAccess: jest.Mock;
  materializeHistory: jest.Mock;
  allowTool: jest.Mock;
  deleteMessages: jest.Mock;
}

interface HarnessOptions {
  canVision?: boolean;
  anonymous?: boolean;
  turns?: readonly (readonly ProviderChunk[])[];
  runtimeTools?: RuntimeTool[];
  backendTools?: BackendTool[];
  rebuiltRuntimeTools?: RuntimeTool[];
  rebuiltBackendTools?: BackendTool[];
  lastMessage?: Message;
  messages?: Message[];
  toolResultCollector?: ToolResultCollectorService;
  backendToolAdapter?: BackendToolAdapter;
  providerRejects?: boolean;
  providerStream?: (request: ProviderRequest) => AsyncIterable<ProviderChunk>;
  tokensPerMessage?: number;
  workspaceId?: UUID;
  workspaceSkills?: BackendSkill[];
  effectiveAnonymousOnly?: boolean;
  /** Memory and past-chat access of the thread's stored permit. */
  storedPersonalContextAccess?: boolean;
  effectivePersonalContextAccess?: boolean;
  contextWindowSize?: number;
  modelName?: string;
  modelConsumesCredits?: boolean;
  mode?: ModelMode | null;
}

function buildHarness(overrides: HarnessOptions = {}): Harness {
  const model = {
    name: overrides.modelName ?? 'claude',
    provider: 'anthropic',
    contextWindowSize: overrides.contextWindowSize,
    canVision: overrides.canVision ?? false,
    canUseTools: (overrides.runtimeTools?.length ?? 0) > 0,
    consumesCredits: overrides.modelConsumesCredits ?? false,
    ...(overrides.modelConsumesCredits
      ? { inputTokenCost: 3, outputTokenCost: 15 }
      : {}),
  } as unknown as LanguageModel;
  const permitted = {
    model,
    anonymousOnly: false,
    memoryAccess: overrides.storedPersonalContextAccess ?? false,
    chatHistoryAccess: overrides.storedPersonalContextAccess ?? false,
  } as unknown as PermittedLanguageModel;
  const thread = {
    id: threadId,
    model: permitted,
    mode: overrides.mode ?? null,
    messages: overrides.messages ?? [],
    isAnonymous: overrides.anonymous ?? false,
    workspaceId: overrides.workspaceId,
    getLastMessage: () => overrides.lastMessage,
  } as unknown as Thread;

  const contextService = {
    get: jest.fn(getFromUserContext({ userId: userId, orgId: orgId })),
  } as unknown as ContextService;
  const eventEmitter = {
    emitAsync: jest.fn().mockResolvedValue([]),
  } as unknown as EventEmitter2;
  const emitAsync = eventEmitter.emitAsync as jest.Mock;
  let telemetryError: unknown;
  const trackRun = jest.fn(
    async (_executionPath: string, createStream: () => Promise<unknown>) => {
      try {
        return await createStream();
      } catch (error) {
        telemetryError = error;
        throw error;
      }
    },
  );
  const runTelemetryService = {
    recordAttempt: jest.fn(),
    track: trackRun,
  } as unknown as RunTelemetryService;

  const findThread = jest.fn().mockResolvedValue({ thread });
  const findThreadUseCase = {
    execute: findThread,
  } as unknown as FindThreadUseCase;
  const effectivePermit = {
    ...permitted,
    anonymousOnly: overrides.effectiveAnonymousOnly ?? permitted.anonymousOnly,
    memoryAccess:
      overrides.effectivePersonalContextAccess ?? permitted.memoryAccess,
    chatHistoryAccess:
      overrides.effectivePersonalContextAccess ?? permitted.chatHistoryAccess,
  } as PermittedLanguageModel;
  const resolveModelAccess = jest.fn().mockResolvedValue(effectivePermit);
  const effectiveRunModelResolver = {
    resolve: resolveModelAccess,
  } as unknown as EffectiveRunModelResolverService;
  const paidCalls = aPaidCallFixture();
  const profileContribute = jest.fn().mockResolvedValue({
    tools: overrides.backendTools ?? [],
    hooks: [createSkillActivationHook],
  });
  if (overrides.rebuiltBackendTools) {
    profileContribute.mockResolvedValueOnce({
      tools: overrides.backendTools ?? [],
      hooks: [createSkillActivationHook],
    });
    profileContribute.mockResolvedValueOnce({
      tools: overrides.rebuiltBackendTools,
    });
  }
  const profile: RunProfile = {
    id: 'chat',
    preamble: 'system prompt',
    capabilities: eager({
      id: 'test_capability',
      description: 'Everything the test run needs.',
      contribute: profileContribute,
    }),
    completionPolicy: DONE_WHEN_MODEL_STOPS,
    maxIterations: 50,
    asksForToolConfirmation: true,
  };
  const runProfileRegistry = {
    get: jest.fn().mockReturnValue(profile),
  } as unknown as RunProfileRegistry;
  const toRuntimeTools = jest
    .fn()
    .mockReturnValue(overrides.runtimeTools ?? []);
  if (overrides.rebuiltRuntimeTools) {
    toRuntimeTools
      .mockReturnValueOnce(overrides.runtimeTools ?? [])
      .mockReturnValueOnce(overrides.rebuiltRuntimeTools);
  }
  const backendToolAdapter =
    overrides.backendToolAdapter ??
    ({ toRuntimeTools } as unknown as BackendToolAdapter);
  const activateSkillOnThread = jest.fn().mockResolvedValue({
    instructions: 'Be a helpful clerk',
    skillName: 'Clerk',
  });
  const activateSkillOnThreadUseCase = {
    execute: activateSkillOnThread,
  } as unknown as ActivateSkillOnThreadUseCase;
  const workspaceContext = overrides.workspaceSkills
    ? ({
        skills: overrides.workspaceSkills.map((skill) => ({
          skill,
          isActive: true,
          isPinned: false,
        })),
      } as unknown as WorkspaceRunContext)
    : undefined;
  const workspaceContextFetch = jest.fn().mockResolvedValue(workspaceContext);
  const buildWorkspaceRunContextUseCase = {
    execute: workspaceContextFetch,
  } as unknown as BuildWorkspaceRunContextUseCase;
  const runProfileAssembler = new RunProfileAssembler(
    new RunCapabilityContextFactory(
      buildWorkspaceRunContextUseCase,
      { execute: jest.fn().mockResolvedValue([]) } as never,
      { execute: jest.fn().mockResolvedValue([]) } as never,
      { execute: jest.fn().mockResolvedValue([]) } as never,
    ),
    findThreadUseCase,
    backendToolAdapter,
    { execute: jest.fn().mockResolvedValue([]) } as never,
    new ToolLoaderCapability(createAssembleToolUseCase()),
  );
  const anonymize = jest.fn().mockResolvedValue({
    anonymizedText: 'Hi {{pii:PERSON_1}}',
    masks: [{ token: '{{pii:PERSON_1}}' }],
  });
  const anonymizeTextForThreadUseCase = {
    execute: anonymize,
  } as unknown as AnonymizeTextForThreadUseCase;
  const createToolResult = jest.fn().mockImplementation((command) =>
    Promise.resolve(
      new ToolResultMessage({
        id: command.id,
        threadId: command.threadId,
        content: command.content,
      }),
    ),
  );
  const createToolResultMessageUseCase = {
    execute: createToolResult,
  } as unknown as CreateToolResultMessageUseCase;
  const userMessage = new UserMessage({
    id: 'user-msg' as UUID,
    threadId,
    content: [],
  });
  const createUser = jest.fn().mockResolvedValue(userMessage);
  const createUserMessageUseCase = {
    execute: createUser,
  } as unknown as CreateUserMessageUseCase;
  const addMessageToThreadUseCase = new AddMessageToThreadUseCase(
    contextService,
    eventEmitter,
  );
  const materializeHistory = jest
    .fn()
    .mockResolvedValue([
      { role: 'user', content: [{ type: 'text', text: 'hi' }] },
    ]);
  const runtimeHistoryMaterializer = {
    materialize: materializeHistory,
  } as unknown as RuntimeHistoryMaterializer;
  const tokensPerText = overrides.tokensPerMessage ?? 1;
  const countTokens = jest.fn((text: string) => (text ? tokensPerText : 0));
  const countTools = jest.fn((tools: readonly unknown[]) =>
    tools.length ? tokensPerText : 0,
  );
  const contextBudgetHookFactory = new ContextBudgetHookFactory();
  const provider = Object.assign(
    new MockProvider(overrides.turns ?? [textTurn('Hello')]),
    {
      tokenEstimator: {
        exact: false,
        tokensPerMessage: 0,
        tokensPerImage: 1_600,
        countText: countTokens,
        countTools,
      } satisfies TokenEstimator,
    },
  );
  if (overrides.providerStream) {
    provider.stream = overrides.providerStream;
  }
  let providerSignal: AbortSignal | undefined;
  const streamProvider = provider.stream.bind(provider);
  provider.stream = (providerRequest) => {
    providerSignal = providerRequest.signal;
    return streamProvider(providerRequest);
  };
  const resolveModelProviderUseCase = {
    execute: overrides.providerRejects
      ? jest.fn().mockRejectedValue(new Error('provider down'))
      : jest.fn().mockResolvedValue(provider),
  } as unknown as ResolveModelProviderUseCase;
  const modelCallObservabilityHookFactory =
    new ModelCallObservabilityHookFactory(eventEmitter);
  const cleanup = jest.fn().mockResolvedValue(undefined);
  const deleteMessages = jest.fn().mockResolvedValue(undefined);
  const allowTool = jest.fn().mockResolvedValue(undefined);
  const messageCleanupService = {
    cleanupTrailingNonAssistantMessages: cleanup,
  } as unknown as MessageCleanupService;
  const save = jest
    .fn()
    .mockImplementation((command) => Promise.resolve(command.message));
  const flushToolResult = jest.fn().mockImplementation((command) =>
    Promise.resolve(
      new ToolResultMessage({
        id: command.id,
        threadId: command.threadId,
        content: command.content,
      }),
    ),
  );
  const persistenceHookFactory = new PersistenceHookFactory(
    { execute: save } as never,
    { execute: flushToolResult } as never,
    addMessageToThreadUseCase,
  );
  const usageHookFactory = new UsageHookFactory(paidCalls.recordPaidCall);
  const creditGateHookFactory = new CreditGateHookFactory(
    paidCalls.admitPaidCall,
    paidCalls.checkFairUse,
  );
  const toolUsageHookFactory = new ToolUsageHookFactory(eventEmitter);
  const toolResultCollector = overrides.toolResultCollector ?? {
    collectToolResults: jest
      .fn()
      .mockResolvedValue({ contents: [], piiMasks: null }),
  };
  const unmaskedTermsService = {
    revealUnmaskedTerms: jest
      .fn()
      .mockImplementation((messages: readonly Message[]) =>
        Promise.resolve([...messages]),
      ),
  } as unknown as UnmaskedTermsService;

  const runAssemblyService = new RunAssemblyService(
    unmaskedTermsService,
    resolveModelProviderUseCase,
    runtimeHistoryMaterializer,
    creditGateHookFactory,
    usageHookFactory,
    new ContextSizeHookFactory({
      execute: jest.fn().mockResolvedValue(undefined),
    } as never),
    modelCallObservabilityHookFactory,
    persistenceHookFactory,
    toolUsageHookFactory,
    new ContextCompactionHookFactory(
      new ConversationSummarizer(
        paidCalls.admitPaidCall,
        paidCalls.recordPaidCall,
        paidCalls.checkFairUse,
      ),
    ),
    contextBudgetHookFactory,
  );
  const getFreeFallback = jest.fn().mockResolvedValue(null);
  const useCase = new ExecuteRunUseCase(
    contextService,
    findThreadUseCase,
    new RunModelAdmissionService(
      effectiveRunModelResolver,
      paidCalls.checkFairUse,
      { execute: getFreeFallback } as unknown as GetFreeFallbackModelUseCase,
      new PersonalContextAccessService(
        createResolveFeatureFlagsUseCase({ [orgId]: [FeatureFlag.Memory] }),
      ),
    ),
    backendToolAdapter,
    activateSkillOnThreadUseCase,
    anonymizeTextForThreadUseCase,
    createUserMessageUseCase,
    createToolResultMessageUseCase,
    addMessageToThreadUseCase,
    messageCleanupService,
    runTelemetryService,
    toolResultCollector as ToolResultCollectorService,
    runAssemblyService,
    runProfileRegistry,
    runProfileAssembler,
    new ThreadRunLock(),
    new ToolCallConfirmationService({
      execute: allowTool,
    } as unknown as AllowMcpToolUseCase),
    { record: jest.fn().mockResolvedValue(undefined) } as never,
    new AnswerRegenerationService(
      paidCalls.admitPaidCall,
      { execute: deleteMessages } as never,
      { execute: jest.fn().mockResolvedValue(undefined) } as never,
    ),
  );

  return {
    useCase,
    findThread,
    save,
    collectUsage: paidCalls.usage,
    fairUse: paidCalls.fairUse,
    getFreeFallback,
    ensureCreditsAvailable: paidCalls.credits,
    cleanup,
    createToolResult: flushToolResult,
    createSeedToolResult: createToolResult,
    emitAsync,
    anonymize,
    activateSkillOnThread,
    workspaceContextFetch,
    profileContribute,
    resolveProfile: runProfileRegistry.get as jest.Mock,
    createUser,
    provider,
    providerSignal: () => providerSignal,
    countTokens,
    countTools,
    trackRun,
    trackedError: () => telemetryError,
    resolveModelAccess,
    materializeHistory,
    allowTool,
    deleteMessages,
  };
}

function realBackendToolAdapter(executeTool: jest.Mock): BackendToolAdapter {
  return new BackendToolAdapter(
    { execute: executeTool } as never,
    { execute: jest.fn() } as never,
  );
}

async function drain<T>(gen: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of gen) {
    items.push(item);
  }
  return items;
}

function userCommand(input = new RunUserInput('Hi there')): ExecuteRunCommand {
  return new ExecuteRunCommand({ profile: { id: 'chat' }, threadId, input });
}

describe('ExecuteRunUseCase', () => {
  const imageInput = () =>
    new RunUserInput('Describe the town hall', [
      {
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]),
        contentType: 'image/jpeg',
      },
    ]);

  it('releases original image buffers before yielding the saved message or starting inference', async () => {
    const input = imageInput();
    const { useCase, provider, createUser } = buildHarness({ canVision: true });
    let save!: (message: UserMessage) => void;
    let started!: () => void;
    const storing = new Promise<void>((resolve) => {
      started = resolve;
    });
    const saved = new Promise<UserMessage>((resolve) => {
      save = resolve;
    });
    createUser.mockImplementation(() => {
      started();
      return saved;
    });
    const stream = await useCase.execute(userCommand(input));
    const first = stream.next();
    const message = new UserMessage({ threadId, content: [] });
    try {
      await storing;
      expect(input.pendingImages).toHaveLength(1);
      save(message);
      expect((await first).value).toBe(message);
      expect(input.pendingImages).toEqual([]);
      expect(provider.requests).toHaveLength(0);
    } finally {
      save(message);
      await first;
      await stream.return('aborted');
    }
  });

  it('releases original image buffers when message persistence fails', async () => {
    const input = imageInput();
    const { useCase, createUser } = buildHarness({ canVision: true });
    createUser.mockRejectedValue(new Error('Image storage failed'));
    await expect(
      drain(await useCase.execute(userCommand(input))),
    ).rejects.toBeDefined();
    expect(input.pendingImages).toEqual([]);
  });

  it('releases original image buffers when preparation fails', async () => {
    const input = imageInput();
    const { useCase, findThread } = buildHarness({ canVision: true });
    findThread.mockRejectedValue(new Error('Thread lookup failed'));
    await expect(useCase.execute(userCommand(input))).rejects.toBeDefined();
    expect(input.pendingImages).toEqual([]);
  });

  it('releases original image buffers if cancelled before streaming', async () => {
    const input = imageInput();
    const { useCase } = buildHarness({ canVision: true });
    const controller = new AbortController();
    const stream = await useCase.execute(
      new ExecuteRunCommand({
        profile: { id: 'chat' },
        threadId,
        input,
        signal: controller.signal,
      }),
    );
    controller.abort();
    expect(await stream.next()).toEqual({ done: true, value: 'aborted' });
    expect(input.pendingImages).toEqual([]);
  });
  it('reads the thread for a second run only after the first run on it ended', async () => {
    let releaseFirstAnswer!: () => void;
    const firstAnswerMayFinish = new Promise<void>(
      (resolve) => (releaseFirstAnswer = resolve),
    );
    let modelCalls = 0;
    const { useCase, findThread } = buildHarness({
      providerStream: async function* () {
        modelCalls += 1;
        if (modelCalls === 1) await firstAnswerMayFinish;
        yield { textDelta: `Answer ${modelCalls}` };
        yield { finishReason: 'stop' };
      },
    });

    const firstRun = drain(await useCase.execute(userCommand()));
    const threadReadsBeforeSecondRun = findThread.mock.calls.length;
    const secondRun = useCase.execute(
      userCommand(new RunUserInput('And the next permit?')),
    );
    await new Promise((resolve) => setImmediate(resolve));

    expect(findThread).toHaveBeenCalledTimes(threadReadsBeforeSecondRun);

    releaseFirstAnswer();
    await firstRun;
    await drain(await secondRun);
    expect(findThread.mock.calls.length).toBeGreaterThan(
      threadReadsBeforeSecondRun,
    );
  });

  it('does not prepare or persist a cancelled run waiting behind another run', async () => {
    const controller = new AbortController();
    const { useCase, findThread, createUser, trackedError } = buildHarness();
    const first = await useCase.execute(userCommand());
    const readsBeforeWait = findThread.mock.calls.length;
    const second = useCase.execute(
      new ExecuteRunCommand({
        profile: { id: 'chat' },
        threadId,
        input: new RunUserInput('Cancelled question'),
        signal: controller.signal,
      }),
    );
    controller.abort();
    const cancelled = await second;
    await expect(cancelled.next()).resolves.toEqual({
      done: true,
      value: 'aborted',
    });
    expect(trackedError()).toBeUndefined();
    expect(findThread).toHaveBeenCalledTimes(readsBeforeWait);
    expect(createUser).not.toHaveBeenCalled();
    await first.return('aborted');
    await drain(await useCase.execute(userCommand()));
    expect(createUser).toHaveBeenCalledTimes(1);
  });

  it('does not persist input cancelled after preparation but before streaming', async () => {
    const controller = new AbortController();
    const { useCase, createUser, cleanup } = buildHarness();
    const stream = await useCase.execute(
      new ExecuteRunCommand({
        profile: { id: 'chat' },
        threadId,
        input: new RunUserInput('Cancelled question'),
        signal: controller.signal,
      }),
    );
    controller.abort();
    await expect(stream.next()).resolves.toEqual({
      done: true,
      value: 'aborted',
    });
    expect(createUser).not.toHaveBeenCalled();
    expect(cleanup).not.toHaveBeenCalled();
    await drain(await useCase.execute(userCommand()));
    expect(createUser).toHaveBeenCalledTimes(1);
  });

  it('attributes every run to the agent-runtime telemetry path', async () => {
    const { useCase, trackRun } = buildHarness();

    await useCase.execute(userCommand());

    expect(trackRun).toHaveBeenCalledWith(
      'agent_runtime',
      expect.any(Function),
    );
  });

  it('denies an existing thread before provider inference after revocation', async () => {
    const { useCase, resolveModelAccess, provider } = buildHarness();
    resolveModelAccess.mockRejectedValue(new RunNoModelFoundError());

    await expect(useCase.execute(userCommand())).rejects.toThrow(
      RunNoModelFoundError,
    );
    expect(provider.requests).toHaveLength(0);
  });

  it('uses the current effective grant anonymous policy', async () => {
    const { useCase, anonymize } = buildHarness({
      effectiveAnonymousOnly: true,
    });

    await drain(await useCase.execute(userCommand()));

    expect(anonymize).toHaveBeenCalled();
  });

  // A user's grants of one model can disagree; only the effective grant
  // merges them, the thread's stored permit is just one of them.
  it.each([
    { stored: true, effective: false, anonymousOnly: false, allowed: false },
    { stored: false, effective: true, anonymousOnly: false, allowed: true },
    { stored: true, effective: true, anonymousOnly: true, allowed: false },
  ])(
    'gives personal context by the current effective grant (stored $stored, effective $effective, enforced anonymous $anonymousOnly)',
    async ({ stored, effective, anonymousOnly, allowed }) => {
      const { useCase, profileContribute } = buildHarness({
        storedPersonalContextAccess: stored,
        effectivePersonalContextAccess: effective,
        effectiveAnonymousOnly: anonymousOnly,
      });

      await drain(await useCase.execute(userCommand()));

      expect(profileContribute).toHaveBeenCalledWith(
        expect.objectContaining({
          personalContext: { memory: allowed, chatHistory: allowed },
        }),
        expect.anything(),
      );
    },
  );

  it('reports unexpected preparation failures to telemetry in the runs error family', async () => {
    const { useCase, findThread, trackedError } = buildHarness();
    findThread.mockRejectedValueOnce(new Error('database connection lost'));

    await expect(useCase.execute(userCommand())).rejects.toMatchObject({
      code: 'UNEXPECTED_RUN_ERROR',
      statusCode: 500,
    });
    expect(trackedError()).toMatchObject({
      code: 'UNEXPECTED_RUN_ERROR',
      statusCode: 500,
    });
  });

  it('streams a plain-chat turn, persisting and metering the assistant message', async () => {
    const { useCase, save, collectUsage } = buildHarness();

    const items = await drain(await useCase.execute(userCommand()));

    // first item is the user message, then the streamed assistant message(s)
    expect(items[0]).toMatchObject({ id: 'user-msg' });
    const assistant = items
      .slice(1)
      .filter((i): i is AssistantMessage => i instanceof AssistantMessage)
      .pop();
    expect(assistant).toBeDefined();
    expect((assistant!.content[0] as TextMessageContent).text).toBe('Hello');

    // persistence + usage hooks fired inside the loop
    expect(save).toHaveBeenCalledTimes(1);
    const savedMessage = save.mock.calls[0][0].message as AssistantMessage;
    expect((savedMessage.content[0] as TextMessageContent).text).toBe('Hello');
    // streamed and persisted assistant copies share the deterministic id
    expect(savedMessage.id).toBe(assistant!.id);
    expect(collectUsage).toHaveBeenCalledWith(chatUsage({ mode: null }));
    expect(collectUsage).toHaveBeenCalledTimes(1);
  });

  it.each([ModelMode.AUTO, ModelMode.MAX, null])(
    'meters model calls with the thread mode %p so usage can be split by mode',
    async (mode) => {
      const { useCase, collectUsage } = buildHarness({ mode });

      await drain(await useCase.execute(userCommand()));

      expect(collectUsage).toHaveBeenCalledWith(chatUsage({ mode: mode }));
    },
  );

  it('runs critical usage before best-effort observability and turn persistence', async () => {
    const { useCase, collectUsage, emitAsync, save } = buildHarness({
      turns: [
        textTurn('The permit is valid.', {
          inputTokens: 18,
          outputTokens: 6,
        }),
      ],
    });

    await drain(await useCase.execute(userCommand()));

    const completionIndex = emitAsync.mock.calls.findIndex(
      ([eventName]) => eventName === InferenceCompletedEvent.EVENT_NAME,
    );
    expect(completionIndex).toBeGreaterThanOrEqual(0);
    expect(collectUsage.mock.invocationCallOrder[0]).toBeLessThan(
      emitAsync.mock.invocationCallOrder[completionIndex],
    );
    expect(emitAsync.mock.invocationCallOrder[completionIndex]).toBeLessThan(
      save.mock.invocationCallOrder[0],
    );
  });

  it('makes no model call and seeds nothing when a fair-use window is reached', async () => {
    const { useCase, fairUse, provider, createUser } = buildHarness();
    fairUse.mockRejectedValue(
      new FairUseLimitReachedError({
        availableAt: '2026-12-16T14:30:00.000Z',
        window: 'short',
      }),
    );

    await expect(
      (async () => drain(await useCase.execute(userCommand())))(),
    ).rejects.toBeInstanceOf(FairUseLimitReachedError);

    expect(fairUse).toHaveBeenCalledWith(
      expect.objectContaining({
        principal: { userId, orgId },
        checkpoint: FairUseCheckpoint.START,
      }),
    );
    expect(createUser).not.toHaveBeenCalled();
    expect(provider.requests).toHaveLength(0);
  });

  it('lets a tool result continue an accepted run above a window, up to the in-run ceiling', async () => {
    const lastMessage = {
      content: [
        new ToolUseMessageContent('chart-1', 'bar_chart', { title: 'Budget' }),
      ],
    } as unknown as Message;
    const toolResultCollector = {
      collectToolResults: jest.fn().mockResolvedValue({
        contents: [
          new ToolResultMessageContent(
            'chart-1',
            'bar_chart',
            'Chart displayed',
          ),
        ],
        piiMasks: null,
      }),
    } as unknown as ToolResultCollectorService;
    const { useCase, fairUse, provider } = buildHarness({
      lastMessage,
      toolResultCollector,
    });
    // The user's cost is between the amount and 1.2 times it.
    fairUse.mockImplementation(async (query) => {
      if (query.checkpoint === FairUseCheckpoint.START) {
        throw new FairUseLimitReachedError({
          availableAt: '2026-12-16T14:30:00.000Z',
          window: 'short',
        });
      }
    });
    const continuation = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunToolResultInput('chart-1', 'bar_chart', 'Chart displayed'),
    });

    await drain(await useCase.execute(continuation));

    expect(provider.requests.length).toBeGreaterThan(0);
    await expect(
      (async () => drain(await useCase.execute(userCommand())))(),
    ).rejects.toBeInstanceOf(FairUseLimitReachedError);
  });

  describe('when fair use refuses the thread model', () => {
    const availableAt = '2026-12-16T14:30:00.000Z';
    const freeModel = {
      id: '523e4567-e89b-12d3-a456-426614174000',
      name: 'mistral-small',
      displayName: 'Mistral Small',
      provider: 'mistral',
      canVision: false,
      canUseTools: false,
      consumesCredits: false,
    } as unknown as LanguageModel;
    const freePermit = (anonymousOnly = false) =>
      ({
        model: freeModel,
        anonymousOnly,
        memoryAccess: false,
        chatHistoryAccess: false,
      }) as unknown as PermittedLanguageModel;

    function refusedHarness(
      options: HarnessOptions,
      fallback: PermittedLanguageModel | null = freePermit(),
    ): Harness {
      const harness = buildHarness({ ...options, modelConsumesCredits: true });
      harness.fairUse.mockImplementation(({ pricing }: CheckFairUseQuery) =>
        pricing?.isPaid
          ? Promise.reject(
              new FairUseLimitReachedError({ availableAt, window: 'short' }),
            )
          : Promise.resolve(),
      );
      harness.getFreeFallback.mockResolvedValue(fallback);
      return harness;
    }

    it('answers an Auto chat on the free fallback model with a notice, billing the free model', async () => {
      const { useCase, collectUsage, provider } = refusedHarness({
        mode: ModelMode.AUTO,
      });
      let admitted: LanguageModel | undefined;

      const items = await drain(
        await useCase.execute(
          new ExecuteRunCommand({
            profile: { id: 'chat' },
            threadId,
            input: new RunUserInput('Hi there'),
            onModelAdmitted: (model) => {
              admitted = model;
            },
          }),
        ),
      );

      expect(items).toContainEqual(
        new RunFairUseNotice({
          availableAt,
          window: 'short',
          fallbackModelName: 'Mistral Small',
        }),
      );
      expect(admitted).toBe(freeModel);
      expect(provider.requests).toHaveLength(1);
      expect(collectUsage).toHaveBeenCalledWith(
        chatUsage({ model: freeModel, mode: ModelMode.AUTO }),
      );
    });

    it('streams one notice, naming the free model, when an image generation on the free model is refused as well', async () => {
      const executeTool = jest
        .fn()
        .mockRejectedValue(
          new FairUseLimitReachedError({ availableAt, window: 'short' }),
        );
      const { useCase } = refusedHarness({
        mode: ModelMode.AUTO,
        backendTools: [new GenerateImageTool()],
        backendToolAdapter: realBackendToolAdapter(executeTool),
        turns: [
          toolCallTurn({
            id: 'image-1',
            name: ToolType.GENERATE_IMAGE,
            input: { prompt: 'Rathaus im Winter' },
          }),
          textTurn('Bilder sind ab 14:30 wieder möglich.'),
        ],
      });

      const items = await drain(await useCase.execute(userCommand()));

      expect(executeTool).toHaveBeenCalledTimes(1);
      expect(items.filter((item) => item instanceof RunFairUseNotice)).toEqual([
        new RunFairUseNotice({
          availableAt,
          window: 'short',
          fallbackModelName: 'Mistral Small',
        }),
      ]);
    });

    it('continues an Auto chat on the free model when a tool result is refused above the in-run ceiling', async () => {
      const lastMessage = {
        content: [new ToolUseMessageContent('ask-1', 'ask_user', {})],
      } as unknown as Message;
      const toolResultCollector = {
        collectToolResults: jest.fn().mockResolvedValue({
          contents: [new ToolResultMessageContent('ask-1', 'ask_user', 'Ja')],
          piiMasks: null,
        }),
      } as unknown as ToolResultCollectorService;
      const { useCase, fairUse, collectUsage } = refusedHarness({
        mode: ModelMode.AUTO,
        lastMessage,
        toolResultCollector,
      });

      const items = await drain(
        await useCase.execute(
          new ExecuteRunCommand({
            profile: { id: 'chat' },
            threadId,
            input: new RunToolResultInput('ask-1', 'ask_user', 'Ja'),
          }),
        ),
      );

      expect(fairUse).toHaveBeenCalledWith(
        expect.objectContaining({ checkpoint: FairUseCheckpoint.IN_RUN }),
      );
      expect(items).toContainEqual(
        new RunFairUseNotice({
          availableAt,
          window: 'short',
          fallbackModelName: 'Mistral Small',
        }),
      );
      expect(collectUsage).toHaveBeenCalledWith(
        chatUsage({ model: freeModel, mode: ModelMode.AUTO }),
      );
    });

    it.each([
      ['a picked model', null],
      ['Max mode', ModelMode.MAX],
    ])(
      'refuses %s with the free model to switch to, without a model call',
      async (_, mode) => {
        const { useCase, provider, createUser } = refusedHarness({ mode });

        const refusal = useCase.execute(userCommand());

        await expect(refusal).rejects.toBeInstanceOf(FairUseLimitReachedError);
        await expect(refusal).rejects.toMatchObject({
          metadata: {
            availableAt,
            window: 'short',
            fallbackModelName: 'Mistral Small',
          },
        });
        expect(createUser).not.toHaveBeenCalled();
        expect(provider.requests).toHaveLength(0);
      },
    );

    it('refuses an Auto chat naming no model when the user has no free model', async () => {
      const { useCase, provider } = refusedHarness(
        { mode: ModelMode.AUTO },
        null,
      );

      const refusal = useCase.execute(userCommand());

      await expect(refusal).rejects.toMatchObject({
        metadata: { availableAt, window: 'short' },
      });
      await expect(refusal).rejects.not.toHaveProperty(
        'metadata.fallbackModelName',
      );
      expect(provider.requests).toHaveLength(0);
    });

    it('refuses an Auto chat whose message has images the free model cannot see, instead of failing on them', async () => {
      const { useCase, getFreeFallback, provider } = refusedHarness({
        mode: ModelMode.AUTO,
        canVision: true,
      });
      getFreeFallback.mockImplementation(
        ({ needsVision }: GetFreeFallbackModelQuery) =>
          Promise.resolve(needsVision ? null : freePermit()),
      );

      await expect(
        useCase.execute(userCommand(imageInput())),
      ).rejects.toBeInstanceOf(FairUseLimitReachedError);
      expect(provider.requests).toHaveLength(0);
    });

    it('never falls back to an anonymous-only model in a chat that is not anonymous', async () => {
      const { useCase, getFreeFallback, provider } = refusedHarness({
        mode: ModelMode.AUTO,
      });
      getFreeFallback.mockImplementation(
        ({ isAnonymous }: GetFreeFallbackModelQuery) =>
          Promise.resolve(isAnonymous ? freePermit(true) : null),
      );

      await expect(useCase.execute(userCommand())).rejects.toBeInstanceOf(
        FairUseLimitReachedError,
      );
      expect(provider.requests).toHaveLength(0);
    });
  });

  describe('when fair use refuses an image generation', () => {
    const availableAt = '2026-12-16T14:30:00.000Z';
    const refusal = new FairUseLimitReachedError({
      availableAt,
      window: 'short',
    });
    const imageCall = (index: number, id: string, prompt: string) => ({
      index,
      id,
      name: ToolType.GENERATE_IMAGE,
      argumentsDelta: JSON.stringify({ prompt }),
    });

    it('answers the calls with the refusal as a tool error, streams one notice and lets the model answer', async () => {
      const executeTool = jest.fn().mockRejectedValue(refusal);
      const { useCase, provider, createToolResult } = buildHarness({
        backendTools: [new GenerateImageTool()],
        backendToolAdapter: realBackendToolAdapter(executeTool),
        turns: [
          [
            {
              toolCallDeltas: [
                imageCall(0, 'image-1', 'Rathaus im Winter'),
                imageCall(1, 'image-2', 'Rathaus im Sommer'),
              ],
            },
            { finishReason: 'tool_calls' },
          ],
          textTurn('Bilder sind ab 14:30 wieder möglich.'),
        ],
      });

      const items = await drain(await useCase.execute(userCommand()));

      expect(items.filter((item) => item instanceof RunFairUseNotice)).toEqual([
        new RunFairUseNotice({ availableAt, window: 'short' }),
      ]);
      const toolError = `The tool didn't provide any result due to the following error in tool usage: ${refusal.message}`;
      expect(createToolResult).toHaveBeenCalledWith(
        expect.objectContaining({
          content: [
            expect.objectContaining({
              toolId: 'image-1',
              result: toolError,
              errorCode: 'FAIR_USE_LIMIT_REACHED',
            }),
            expect.objectContaining({
              toolId: 'image-2',
              result: toolError,
              errorCode: 'FAIR_USE_LIMIT_REACHED',
            }),
          ],
        }),
      );
      expect(provider.requests).toHaveLength(2);
    });

    it('streams the notice when settling the open calls of a continued run refuses one', async () => {
      const lastMessage = {
        content: [new ToolUseMessageContent('ask-1', 'ask_user', {})],
      } as unknown as Message;
      const toolResultCollector = {
        collectToolResults: jest.fn().mockResolvedValue({
          contents: [new ToolResultMessageContent('ask-1', 'ask_user', 'Ja')],
          piiMasks: null,
          fairUseNotice: new RunFairUseNotice({ availableAt, window: 'short' }),
        }),
      } as unknown as ToolResultCollectorService;
      const { useCase } = buildHarness({ lastMessage, toolResultCollector });

      const items = await drain(
        await useCase.execute(
          new ExecuteRunCommand({
            profile: { id: 'chat' },
            threadId,
            input: new RunToolResultInput('ask-1', 'ask_user', 'Ja'),
          }),
        ),
      );

      expect(items).toContainEqual(
        new RunFairUseNotice({ availableAt, window: 'short' }),
      );
    });
  });

  it('removes the seeded message when the first paid call is rejected', async () => {
    const { useCase, ensureCreditsAvailable, provider, createUser, cleanup } =
      buildHarness({ modelConsumesCredits: true });
    ensureCreditsAvailable.mockRejectedValue(
      new CreditBudgetExceededError({
        orgId,
        creditsUsed: 100,
        monthlyCredits: 100,
      }),
    );

    await expect(
      drain(await useCase.execute(userCommand())),
    ).rejects.toBeInstanceOf(CreditBudgetExceededError);

    expect(createUser).toHaveBeenCalledTimes(1);
    expect(provider.requests).toHaveLength(0);
    expect(cleanup).toHaveBeenCalledWith(threadId, expect.any(Set));
  });

  describe('regenerating the last answer', () => {
    const prompt = (id: string) =>
      new UserMessage({ id: id as UUID, threadId, content: [] });
    const answer = (id: string, content: AssistantMessage['content'] = []) =>
      new AssistantMessage({ id: id as UUID, threadId, content });
    const history = (): Message[] => [
      prompt('prompt-1'),
      answer('answer-1'),
      prompt('prompt-2'),
      answer('answer-2-call', [
        new ToolUseMessageContent('call-1', 'internet_search', {}),
      ]),
      new ToolResultMessage({
        id: 'answer-2-result' as UUID,
        threadId,
        content: [
          new ToolResultMessageContent('call-1', 'internet_search', '[]'),
        ],
      }),
      answer('answer-2'),
    ];
    const regenerateCommand = () =>
      new ExecuteRunCommand({
        profile: { id: 'chat' },
        threadId,
        input: new RunRegenerateInput(),
      });

    it('deletes everything after the last prompt and answers that prompt on the history before', async () => {
      const { useCase, deleteMessages, materializeHistory, createUser } =
        buildHarness({ messages: history() });

      await drain(await useCase.execute(regenerateCommand()));

      expect(deleteMessages).toHaveBeenCalledWith({
        threadId,
        messageIds: ['answer-2-call', 'answer-2-result', 'answer-2'],
      });
      const [{ messages }] = materializeHistory.mock.calls[0] as [
        { messages: Message[] },
      ];
      expect(messages.map(({ id }) => id)).toEqual([
        'prompt-1',
        'answer-1',
        'prompt-2',
      ]);
      expect(createUser).not.toHaveBeenCalled();
    });

    it('keeps a result a stopped run stored late for a call of the earlier answer', async () => {
      const lateResult = new ToolResultMessage({
        id: 'late-result' as UUID,
        threadId,
        content: [
          new ToolResultMessageContent('call-0', 'internet_search', '[]'),
        ],
      });
      const { useCase, deleteMessages } = buildHarness({
        messages: [
          prompt('prompt-1'),
          answer('answer-1-call', [
            new ToolUseMessageContent('call-0', 'internet_search', {}),
          ]),
          prompt('prompt-2'),
          lateResult,
          answer('answer-2'),
        ],
      });

      await drain(await useCase.execute(regenerateCommand()));

      expect(deleteMessages).toHaveBeenCalledWith({
        threadId,
        messageIds: ['answer-2'],
      });
    });

    it('keeps the old answer when the credits are used up', async () => {
      const { useCase, ensureCreditsAvailable, deleteMessages, provider } =
        buildHarness({ messages: history(), modelConsumesCredits: true });
      ensureCreditsAvailable.mockRejectedValue(
        new CreditBudgetExceededError({
          orgId,
          creditsUsed: 100,
          monthlyCredits: 100,
        }),
      );

      await expect(
        drain(await useCase.execute(regenerateCommand())),
      ).rejects.toBeInstanceOf(CreditBudgetExceededError);

      expect(deleteMessages).not.toHaveBeenCalled();
      expect(provider.requests).toHaveLength(0);
    });
  });

  it('preserves a seeded tool result when its continuation call is rejected', async () => {
    const lastMessage = {
      content: [
        new ToolUseMessageContent('chart-1', 'bar_chart', { title: 'Budget' }),
      ],
    } as unknown as Message;
    const toolResultCollector = {
      collectToolResults: jest.fn().mockResolvedValue({
        contents: [
          new ToolResultMessageContent(
            'chart-1',
            'bar_chart',
            'Chart displayed',
          ),
        ],
        piiMasks: null,
      }),
    } as unknown as ToolResultCollectorService;
    const { useCase, ensureCreditsAvailable, createSeedToolResult, cleanup } =
      buildHarness({
        modelConsumesCredits: true,
        lastMessage,
        toolResultCollector,
      });
    ensureCreditsAvailable.mockRejectedValue(
      new CreditBudgetExceededError({
        orgId,
        creditsUsed: 100,
        monthlyCredits: 100,
      }),
    );
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunToolResultInput('chart-1', 'bar_chart', 'Chart displayed'),
    });

    await expect(drain(await useCase.execute(command))).rejects.toBeInstanceOf(
      CreditBudgetExceededError,
    );

    expect(createSeedToolResult).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it.each(['failure', 'abort', 'close'] as const)(
    'keeps a settled mixed tool batch after continuation %s',
    async (termination) => {
      const controller = new AbortController();
      const lastMessage = {
        content: [
          new ToolUseMessageContent('chart-1', 'bar_chart', {
            title: 'Budget',
          }),
          new ToolUseMessageContent('search-1', 'internet_search', {
            query: 'Berlin budget',
          }),
        ],
      } as unknown as Message;
      const executeTool = jest.fn().mockResolvedValue('Budget found');
      const collector = new ToolResultCollectorService(
        { execute: executeTool } as never,
        { execute: jest.fn() } as never,
        { get: jest.fn().mockReturnValue(userId) } as never,
        { emitAsync: jest.fn().mockResolvedValue([]) } as never,
      );
      const { useCase, cleanup, createSeedToolResult, findThread } =
        buildHarness({
          lastMessage,
          backendTools: [new BarChartTool(), new InternetSearchTool()],
          toolResultCollector: collector,
          providerRejects: termination === 'failure',
        });
      const { thread } = (await findThread()) as { thread: Thread };
      thread.messages = [lastMessage];
      thread.getLastMessage = () => thread.messages.at(-1);
      cleanup.mockImplementation((_id: UUID, ownedIds: ReadonlySet<UUID>) => {
        thread.messages = thread.messages.filter(
          (message) => !ownedIds.has(message.id),
        );
      });
      const stream = await useCase.execute(
        new ExecuteRunCommand({
          profile: { id: 'chat' },
          threadId,
          input: new RunToolResultInput('chart-1', 'bar_chart', 'Displayed'),
          signal: controller.signal,
        }),
      );
      const seed = await stream.next();
      expect(seed.value).toBeInstanceOf(ToolResultMessage);
      expect(createSeedToolResult).toHaveBeenCalledTimes(1);
      expect(executeTool).toHaveBeenCalledTimes(1);

      if (termination === 'failure') {
        await expect(drain(stream)).rejects.toThrow('provider down');
      } else if (termination === 'abort') {
        controller.abort();
        await expect(drain(stream)).resolves.toEqual([]);
      } else {
        await stream.return('aborted');
      }

      expect(thread.getLastMessage()).toBeInstanceOf(ToolResultMessage);
      await expect(
        drain(
          await useCase.execute(
            new ExecuteRunCommand({
              profile: { id: 'chat' },
              threadId,
              input: new RunToolResultInput(
                'chart-1',
                'bar_chart',
                'Displayed',
              ),
            }),
          ),
        ),
      ).rejects.toMatchObject({ code: 'RUN_INVALID_INPUT' });
      expect(executeTool).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ['length', 'INFERENCE_OUTPUT_LIMIT'],
    ['refusal', 'INFERENCE_FAILED'],
    ['pause_turn', 'INFERENCE_FAILED'],
  ] as const)(
    'preserves completed tools when a later call terminates with %s',
    async (finishReason, code) => {
      const execute = jest.fn().mockResolvedValue('permit found');
      const lookupTool = {
        name: 'lookup_permit',
        description: 'Look up a permit',
        parameters: { type: 'object' },
        execute,
      };
      const {
        useCase,
        save,
        createToolResult,
        cleanup,
        provider,
        collectUsage,
      } = buildHarness({
        modelConsumesCredits: true,
        runtimeTools: [lookupTool],
        turns: [
          toolCallTurn({ id: 'permit-1', name: lookupTool.name, input: {} }),
          [
            {
              finishReason,
              usage: {
                inputTokens: 2,
                cacheReadInputTokens: 39915,
                outputTokens: 32000,
              },
            },
          ],
        ],
      });
      await expect(
        drain(await useCase.execute(userCommand())),
      ).rejects.toMatchObject({ code });
      expect(execute).toHaveBeenCalledTimes(1);
      expect(provider.requests).toHaveLength(2);
      expect(save).toHaveBeenCalledTimes(1);
      expect(createToolResult).toHaveBeenCalledTimes(1);
      expect(collectUsage).toHaveBeenCalledTimes(2);
      expect(cleanup).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['length', 'INFERENCE_OUTPUT_LIMIT'],
    ['refusal', 'INFERENCE_FAILED'],
    ['pause_turn', 'INFERENCE_FAILED'],
  ] as const)(
    'cleans up a first-turn %s without visible output or completed tools',
    async (finishReason, code) => {
      const { useCase, cleanup, provider } = buildHarness({
        turns: [
          [{ finishReason, usage: { inputTokens: 2, outputTokens: 32000 } }],
        ],
      });
      await expect(
        drain(await useCase.execute(userCommand())),
      ).rejects.toMatchObject({ code });
      expect(provider.requests).toHaveLength(1);
      expect(cleanup).toHaveBeenCalledTimes(1);
    },
  );

  it('preserves completed tool phases when a later paid call is rejected', async () => {
    const execute = jest.fn().mockResolvedValue('permit found');
    const lookupTool = {
      name: 'lookup_permit',
      description: 'Look up a permit',
      parameters: { type: 'object' },
      execute,
    };
    const {
      useCase,
      ensureCreditsAvailable,
      collectUsage,
      save,
      createToolResult,
      cleanup,
    } = buildHarness({
      modelConsumesCredits: true,
      runtimeTools: [lookupTool],
      turns: [
        toolCallTurn({ id: 'permit-1', name: lookupTool.name, input: {} }),
        textTurn('The permit exists.'),
      ],
    });
    ensureCreditsAvailable
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(
        new CreditBudgetExceededError({
          orgId,
          creditsUsed: 101,
          monthlyCredits: 100,
        }),
      );

    await expect(
      drain(await useCase.execute(userCommand())),
    ).rejects.toBeInstanceOf(CreditBudgetExceededError);

    expect(execute).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(createToolResult).toHaveBeenCalledTimes(1);
    expect(collectUsage.mock.invocationCallOrder[0]).toBeLessThan(
      ensureCreditsAvailable.mock.invocationCallOrder[1],
    );
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('ends the run with the credit error and keeps the turn when a tool call is refused for credits', async () => {
    const refusal = new CreditBudgetExceededError({
      orgId,
      creditsUsed: 100,
      monthlyCredits: 100,
    });
    const executeTool = jest.fn().mockRejectedValue(refusal);
    const { useCase, provider, createToolResult, cleanup } = buildHarness({
      backendTools: [new InternetSearchTool()],
      backendToolAdapter: realBackendToolAdapter(executeTool),
      turns: [
        toolCallTurn({
          id: 'search-1',
          name: ToolType.INTERNET_SEARCH,
          input: { query: 'Berlin budget' },
        }),
        textTurn('Dieser Text wird nie angefordert.'),
      ],
    });

    const failure = drain(await useCase.execute(userCommand()));

    await expect(failure).rejects.toBeInstanceOf(CreditBudgetExceededError);
    await expect(failure).rejects.toMatchObject({
      code: refusal.code,
      message: refusal.message,
    });
    expect(executeTool).toHaveBeenCalledTimes(1);
    expect(provider.requests).toHaveLength(1);
    expect(createToolResult).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('preserves completed tool phases when a later paid call omits usage', async () => {
    const execute = jest.fn().mockResolvedValue('permit found');
    const lookupTool = {
      name: 'lookup_permit',
      description: 'Look up a permit',
      parameters: { type: 'object' },
      execute,
    };
    const { useCase, save, createToolResult, cleanup } = buildHarness({
      modelConsumesCredits: true,
      runtimeTools: [lookupTool],
      turns: [
        toolCallTurn({ id: 'permit-1', name: lookupTool.name, input: {} }),
        [
          {
            toolCallDeltas: [
              {
                index: 0,
                id: 'permit-2',
                name: lookupTool.name,
                argumentsDelta: '{"parcelId":"incomplete"',
              },
            ],
          },
          { finishReason: 'tool_calls' },
        ],
      ],
    });

    await expect(drain(await useCase.execute(userCommand()))).rejects.toThrow(
      'Agent runtime failed',
    );

    expect(execute).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(createToolResult).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('preserves completed tool phases when a later paid stream fails without usage', async () => {
    const execute = jest.fn().mockResolvedValue('permit found');
    const lookupTool = {
      name: 'lookup_permit',
      description: 'Look up a permit',
      parameters: { type: 'object' },
      execute,
    };
    let calls = 0;
    const { useCase, save, createToolResult, cleanup } = buildHarness({
      modelConsumesCredits: true,
      runtimeTools: [lookupTool],
      providerStream: async function* () {
        calls += 1;
        if (calls === 1) {
          yield* toolCallTurn({
            id: 'permit-1',
            name: lookupTool.name,
            input: {},
          });
          return;
        }
        yield {};
        throw new ModelProviderError({
          kind: 'timeout',
          stage: 'stream_consumption',
          timeoutSource: 'whole_stream',
          cause: new Error('stream deadline exceeded'),
        });
      },
    });

    await expect(
      drain(await useCase.execute(userCommand())),
    ).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE_TIMEOUT_ANTHROPIC' });

    expect(calls).toBe(2);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(createToolResult).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('does not execute tools after paid output arrives without usage', async () => {
    const execute = jest.fn().mockResolvedValue('permit found');
    const lookupTool = {
      name: 'lookup_permit',
      description: 'Look up a permit',
      parameters: { type: 'object' },
      execute,
    };
    const { useCase, provider, cleanup } = buildHarness({
      modelConsumesCredits: true,
      runtimeTools: [lookupTool],
      turns: [
        toolCallTurn({ id: 'permit-1', name: lookupTool.name, input: {} }, {}),
      ],
    });

    await expect(drain(await useCase.execute(userCommand()))).rejects.toThrow(
      'Agent runtime failed',
    );

    expect(provider.requests).toHaveLength(1);
    expect(execute).not.toHaveBeenCalled();
    expect(cleanup).toHaveBeenCalledWith(threadId, expect.any(Set));
  });

  it('inherits child usage and observability without persisting its transcript', async () => {
    const childModel = {
      name: 'gpt-5-mini',
      provider: 'azure',
      inputTokenCost: 0.25,
      outputTokenCost: 2,
    } as LanguageModel;
    const childTurns = [
      toolCallTurn(
        { id: 'child-tool-1', name: 'child_lookup', input: {} },
        { inputTokens: 5, outputTokens: 1 },
      ),
      textTurn('Child analysis complete.', {
        inputTokens: 7,
        outputTokens: 2,
      }),
    ];
    let childTurn = 0;
    const childProvider: ModelProvider = {
      name: 'azure:gpt-5-mini',
      async *stream() {
        const chunks = childTurns[childTurn] ?? [];
        childTurn += 1;
        for (const chunk of chunks) yield chunk;
      },
    };
    const childTool: RuntimeTool = {
      name: 'child_lookup',
      description: 'Look up child-only research data.',
      parameters: { type: 'object' },
      execute: () => 'Child-only lookup result.',
    };
    const delegate: RuntimeTool = {
      name: 'delegate_research',
      description: 'Delegate research to another configured model.',
      parameters: { type: 'object' },
      execute: async (
        _input: Record<string, unknown>,
        ctx: ToolExecutionContext,
      ) => {
        RuntimeModelRegistry.fromContext(ctx.context).register(
          childProvider,
          childModel,
        );
        await drain(
          ctx.runChild({
            instructions: 'Research the permit.',
            model: childProvider,
            messages: [
              {
                role: 'user',
                content: [{ type: 'text', text: 'Review the permit.' }],
              },
            ],
            tools: [childTool],
          }),
        );
        return 'Child research complete.';
      },
    };
    const {
      useCase,
      collectUsage,
      ensureCreditsAvailable,
      emitAsync,
      save,
      createToolResult,
    } = buildHarness({
      runtimeTools: [delegate],
      turns: [
        toolCallTurn({ id: 'delegate-1', name: delegate.name, input: {} }),
        textTurn('The permit research is complete.'),
      ],
    });

    await drain(await useCase.execute(userCommand()));

    expect(save).toHaveBeenCalledTimes(2);
    expect(createToolResult).toHaveBeenCalledTimes(1);
    expect(collectUsage).toHaveBeenCalledWith(
      chatUsage({
        model: childModel,
        inputTokens: 7,
        outputTokens: 2,
        mode: null,
      }),
    );
    expect(ensureCreditsAvailable).toHaveBeenCalledWith({ userId, orgId });
    const completions = emitAsync.mock.calls
      .filter(([name]) => name === InferenceCompletedEvent.EVENT_NAME)
      .map(([, event]) => event as InferenceCompletedEvent);
    const childCompletion = completions.find(
      (event) => event.model === childModel.name,
    );
    expect(childCompletion).toMatchObject({
      model: childModel.name,
      provider: childModel.provider,
    });
    expect(
      completions.filter((event) => event.model !== childModel.name),
    ).toHaveLength(2);
    expect(
      completions.filter((event) => event.model === childModel.name),
    ).toHaveLength(2);
    expect(
      (
        collectUsage.mock.calls.find(
          ([command]) =>
            (command as CollectCriticalUsageCommand).consumption.providerModel
              .modelName === childModel.name,
        )?.[0] as CollectCriticalUsageCommand | undefined
      )?.requestId,
    ).toBe(childCompletion?.modelCallId);
    expect(new Set(completions.map((event) => event.modelCallId)).size).toBe(
      completions.length,
    );
  });

  it('uses the runtime retry defaults with the resolved provider directly', async () => {
    jest.useFakeTimers();
    let attempts = 0;
    const { useCase } = buildHarness({
      providerStream: async function* () {
        attempts += 1;
        if (attempts < 4) {
          throw new ModelProviderError({
            kind: 'server',
            stage: 'stream_establishment',
            upstreamStatus: 503,
            cause: new Error('service unavailable'),
          });
        }
        yield { textDelta: 'Recovered response', finishReason: 'stop' };
      },
    });

    const result = drain(await useCase.execute(userCommand()));
    await jest.advanceTimersByTimeAsync(10_000);

    await expect(result).resolves.toEqual(expect.any(Array));
    expect(attempts).toBe(4);
    jest.useRealTimers();
  });

  it('preserves the persisted transcript when the tool-failure breaker trips', async () => {
    const failingTool = {
      name: 'create_document',
      description: 'Creates a document',
      parameters: { type: 'object', properties: {} },
      execute: jest
        .fn()
        .mockRejectedValue(
          new Error("Invalid parameters: missing required parameter 'title'"),
        ),
    };
    const failingCall = {
      id: 'doc-1',
      name: 'create_document',
      input: { content: '<h1>Bericht</h1>' },
    };
    const { useCase, cleanup } = buildHarness({
      runtimeTools: [failingTool],
      turns: [
        toolCallTurn(failingCall),
        toolCallTurn(failingCall),
        toolCallTurn(failingCall),
      ],
    });

    await expect(
      drain(await useCase.execute(userCommand())),
    ).rejects.toMatchObject({ code: 'RUN_TOOL_EXECUTION_FAILED' });

    // Like max-iterations, the completed tool phases stay — cleanup would
    // delete the failed turn and re-arm its pending tool calls.
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('fails and cleans up when the provider returns no assistant content', async () => {
    const { useCase, save, collectUsage, cleanup } = buildHarness({
      turns: [
        [
          {
            finishReason: 'stop',
            usage: { inputTokens: 17, outputTokens: 0 },
          },
        ],
      ],
    });

    await expect(
      drain(await useCase.execute(userCommand())),
    ).rejects.toMatchObject({
      code: 'INFERENCE_FAILED',
      message: 'Inference failed: model returned an empty response',
    });
    expect(save).not.toHaveBeenCalled();
    expect(collectUsage).toHaveBeenCalledTimes(1);
    expect(collectUsage).toHaveBeenCalledWith(
      chatUsage({
        inputTokens: 17,
        outputTokens: 0,
        mode: null,
      }),
    );
    expect(cleanup).toHaveBeenCalledWith(threadId, expect.any(Set));
  });

  it('collects usage once before surfacing assistant persistence failure', async () => {
    const { useCase, save, collectUsage } = buildHarness({
      turns: [
        textTurn('Billable response', { inputTokens: 23, outputTokens: 5 }),
      ],
    });
    save.mockRejectedValueOnce(new Error('database unavailable'));

    await expect(
      drain(await useCase.execute(userCommand())),
    ).rejects.toMatchObject({ code: 'RUN_EXECUTION_FAILED' });

    expect(collectUsage).toHaveBeenCalledTimes(1);
    expect(collectUsage).toHaveBeenCalledWith(
      chatUsage({
        inputTokens: 23,
        outputTokens: 5,
        mode: null,
      }),
    );
  });

  it('passes the request cancellation signal to the runtime provider call', async () => {
    const controller = new AbortController();
    const { useCase, providerSignal } = buildHarness();
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunUserInput('Hi there'),
      signal: controller.signal,
    });

    await drain(await useCase.execute(command));

    expect(providerSignal()).toBeDefined();
    expect(providerSignal()).not.toBe(controller.signal);
    expect(providerSignal()?.aborted).toBe(false);
  });

  it('cleans up an orphaned tool-use message when cancellation follows persistence', async () => {
    const controller = new AbortController();
    const lookupTool = {
      name: 'search_municipal_records',
      description: 'Search municipal records',
      parameters: { type: 'object' },
      execute: jest.fn().mockResolvedValue('record found'),
    };
    const { useCase, save, cleanup } = buildHarness({
      runtimeTools: [lookupTool],
      turns: [
        toolCallTurn({
          id: 'records-1',
          name: lookupTool.name,
          input: { query: '2026 budget amendment' },
        }),
      ],
    });
    save.mockImplementationOnce(async (saveCommand) => {
      controller.abort();
      return saveCommand.message;
    });
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunUserInput('Find the budget amendment'),
      signal: controller.signal,
    });

    await drain(await useCase.execute(command));

    expect(cleanup).toHaveBeenCalledWith(threadId, expect.any(Set));
  });

  it('persists partial text before cleanup when the provider fails', async () => {
    const order: string[] = [];
    const { useCase, save, cleanup, createUser } = buildHarness({
      providerStream: async function* () {
        yield { textDelta: 'Partial answer' };
        throw new Error('provider disconnected');
      },
    });
    save.mockImplementation(async (saveCommand) => {
      order.push('save');
      return saveCommand.message;
    });
    cleanup.mockImplementation(async () => {
      order.push('cleanup');
    });

    await expect(drain(await useCase.execute(userCommand()))).rejects.toThrow();

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0].message.content).toMatchObject([
      { text: 'Partial answer' },
    ]);
    expect(cleanup).toHaveBeenCalledWith(
      threadId,
      new Set([
        (await createUser.mock.results[0].value).id,
        save.mock.calls[0][0].message.id,
      ]),
    );
    expect(order).toEqual(['save', 'cleanup']);
  });

  it('persists partial text when client cancellation interrupts the model', async () => {
    const controller = new AbortController();
    const { useCase, save, cleanup } = buildHarness({
      providerStream: async function* () {
        yield { textDelta: 'Partial answer' };
        controller.abort();
        yield { textDelta: 'not retained' };
      },
    });
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunUserInput('Hi there'),
      signal: controller.signal,
    });

    await drain(await useCase.execute(command));

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0].message.content).toMatchObject([
      { text: 'Partial answer' },
    ]);
    expect(cleanup).toHaveBeenCalledWith(threadId, expect.any(Set));
  });

  it('still cleans up when critical usage persistence fails during cancellation', async () => {
    const controller = new AbortController();
    const { useCase, collectUsage, cleanup } = buildHarness({
      modelConsumesCredits: true,
      providerStream: async function* () {
        yield {
          textDelta: 'Partial paid answer',
          usage: { inputTokens: 12, outputTokens: 4 },
        };
        controller.abort();
        yield { textDelta: 'not retained' };
      },
    });
    collectUsage.mockRejectedValue(new Error('usage database unavailable'));
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunUserInput('Hi there'),
      signal: controller.signal,
    });

    await expect(drain(await useCase.execute(command))).rejects.toMatchObject({
      code: 'RUN_EXECUTION_FAILED',
    });

    expect(collectUsage).toHaveBeenCalledTimes(1);
    expect(cleanup).toHaveBeenCalledWith(threadId, expect.any(Set));
  });

  it('executes a tool in-loop and persists the grouped tool result', async () => {
    const execute = jest.fn().mockResolvedValue('sunny in Berlin');
    const searchTool = {
      name: 'get_weather',
      description: 'weather',
      parameters: { type: 'object' },
      execute,
    };
    const { useCase, save, createToolResult } = buildHarness({
      runtimeTools: [searchTool],
      turns: [
        toolCallTurn({
          id: 'c1',
          name: 'get_weather',
          input: { city: 'Berlin' },
        }),
        textTurn('It is sunny.'),
      ],
    });

    const items = await drain(await useCase.execute(userCommand()));

    // the tool ran in-loop
    expect(execute).toHaveBeenCalledTimes(1);
    // two assistant turns persisted (tool call + final text), grouped tool result once
    expect(save).toHaveBeenCalledTimes(2);
    expect(createToolResult).toHaveBeenCalledTimes(1);
    const finalText = items
      .filter((i): i is AssistantMessage => i instanceof AssistantMessage)
      .map((m) => (m.content[0] as TextMessageContent)?.text)
      .filter(Boolean)
      .pop();
    expect(finalText).toBe('It is sunny.');

    // the streamed and persisted tool-result copies share a deterministic id
    const streamedToolResult = items.find(
      (i): i is ToolResultMessage => i instanceof ToolResultMessage,
    );
    const persistedCommand = createToolResult.mock.calls[0][0] as {
      id?: string;
    };
    expect(streamedToolResult).toBeDefined();
    expect(persistedCommand.id).toBe(streamedToolResult!.id);
  });

  it('ends a routine run after its finish_routine call without calling the model again', async () => {
    const executeTool = jest.fn();
    const { useCase, provider, createToolResult } = buildHarness({
      backendTools: [new FinishRoutineTool()],
      backendToolAdapter: realBackendToolAdapter(executeTool),
      turns: [
        toolCallTurn({
          id: 'call-finish',
          name: ToolType.FINISH_ROUTINE,
          input: {},
        }),
        textTurn('Dieser Text wird nie angefordert.'),
      ],
    });

    const items = await drain(await useCase.execute(userCommand()));

    expect(provider.requests).toHaveLength(1);
    expect(executeTool).not.toHaveBeenCalled();
    expect(createToolResult).toHaveBeenCalledWith(
      expect.objectContaining({
        content: [
          expect.objectContaining({
            toolId: 'call-finish',
            result: 'Tool execution is handled externally',
          }),
        ],
      }),
    );
    expect(items.at(-1)).toBeInstanceOf(ToolResultMessage);
  });

  it('continues a thread as a chat when its history holds a finish_routine call the chat does not offer', async () => {
    const weatherTool = {
      name: 'get_weather',
      description: 'weather',
      parameters: { type: 'object' },
      execute: jest.fn(),
    };
    const { useCase, provider, materializeHistory } = buildHarness({
      runtimeTools: [weatherTool],
      turns: [textTurn('Es waren zwei Verordnungen zum Polizeirecht.')],
    });
    materializeHistory.mockResolvedValueOnce([
      {
        role: 'user',
        content: [{ type: 'text', text: 'Prüfe die Verkündungsplattform.' }],
      },
      {
        role: 'assistant',
        content: [
          {
            type: 'tool_use',
            id: 'call-finish',
            name: ToolType.FINISH_ROUTINE,
            input: {},
          },
        ],
      },
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'call-finish',
            toolName: ToolType.FINISH_ROUTINE,
            result: 'Tool execution is handled externally',
          },
        ],
      },
      {
        role: 'user',
        content: [{ type: 'text', text: 'Welche Verordnungen waren das?' }],
      },
    ]);

    const items = await drain(
      await useCase.execute(
        userCommand(new RunUserInput('Welche Verordnungen waren das?')),
      ),
    );

    const [request] = provider.requests;
    expect(request.tools.map((tool) => tool.name)).toEqual(['get_weather']);
    expect(request.messages[1].content).toEqual([
      expect.objectContaining({
        type: 'tool_use',
        name: ToolType.FINISH_ROUTINE,
      }),
    ]);
    const answer = items
      .filter((i): i is AssistantMessage => i instanceof AssistantMessage)
      .pop();
    expect((answer?.content[0] as TextMessageContent).text).toBe(
      'Es waren zwei Verordnungen zum Polizeirecht.',
    );
  });

  it('emits each message-added event exactly once for a tool loop', async () => {
    const runtimeTool = {
      name: 'get_weather',
      description: 'weather',
      parameters: { type: 'object' },
      execute: jest.fn().mockResolvedValue('sunny'),
    };
    const { useCase, emitAsync } = buildHarness({
      runtimeTools: [runtimeTool],
      turns: [
        toolCallTurn({ id: 'c1', name: runtimeTool.name, input: {} }),
        textTurn('It is sunny.'),
      ],
    });

    await drain(await useCase.execute(userCommand()));

    const additions = emitAsync.mock.calls.filter(
      ([eventName]) => eventName === ThreadMessageAddedEvent.EVENT_NAME,
    );
    expect(additions).toEqual(
      [1, 2, 3, 4].map((messageCount) => [
        ThreadMessageAddedEvent.EVENT_NAME,
        new ThreadMessageAddedEvent(userId, orgId, threadId, messageCount),
      ]),
    );
  });

  it('does not stream a grouped tool result when its persistence fails', async () => {
    const execute = jest.fn().mockResolvedValue('classified record');
    const lookupTool = {
      name: 'lookup_record',
      description: 'Look up a municipal record',
      parameters: { type: 'object' },
      execute,
    };
    const { useCase, createToolResult } = buildHarness({
      runtimeTools: [lookupTool],
      turns: [
        toolCallTurn({ id: 'record-1', name: lookupTool.name, input: {} }),
      ],
    });
    createToolResult.mockRejectedValue(new Error('database unavailable'));
    const items: RunStreamItem[] = [];

    await expect(async () => {
      for await (const item of await useCase.execute(userCommand())) {
        items.push(item);
      }
    }).rejects.toBeDefined();

    expect(execute).toHaveBeenCalledTimes(1);
    expect(items).not.toContainEqual(expect.any(ToolResultMessage));
  });

  it('retains completed tool results when the runtime reaches its iteration cap', async () => {
    const execute = jest.fn().mockResolvedValue('municipal record found');
    const lookupTool = {
      name: 'search_municipal_records',
      description: 'Search municipal records',
      parameters: { type: 'object' },
      execute,
    };
    const turns = Array.from({ length: 50 }, (_, iteration) =>
      toolCallTurn({
        id: `records-${iteration}`,
        name: lookupTool.name,
        input: { query: `budget amendment ${iteration + 1}` },
      }),
    );
    const { useCase, createToolResult, cleanup } = buildHarness({
      runtimeTools: [lookupTool],
      turns,
    });

    await expect(
      drain(await useCase.execute(userCommand())),
    ).rejects.toBeInstanceOf(RunMaxIterationsReachedError);

    expect(execute).toHaveBeenCalledTimes(50);
    expect(createToolResult).toHaveBeenCalledTimes(50);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('cleans up the final tool-use turn when its max-iteration flush fails', async () => {
    const execute = jest.fn().mockResolvedValue('municipal record found');
    const lookupTool = {
      name: 'search_municipal_records',
      description: 'Search municipal records',
      parameters: { type: 'object' },
      execute,
    };
    const turns = Array.from({ length: 50 }, (_, iteration) =>
      toolCallTurn({
        id: `records-${iteration}`,
        name: lookupTool.name,
        input: { query: `budget amendment ${iteration + 1}` },
      }),
    );
    const { useCase, createToolResult, cleanup, save } = buildHarness({
      runtimeTools: [lookupTool],
      turns,
    });
    createToolResult.mockImplementation(async (createCommand) => {
      if (createToolResult.mock.calls.length === 50) {
        throw new Error('database unavailable');
      }
      return new ToolResultMessage({
        id: createCommand.id,
        threadId: createCommand.threadId,
        content: createCommand.content,
      });
    });

    await expect(drain(await useCase.execute(userCommand()))).rejects.toThrow(
      'Run execution failed',
    );

    expect(execute).toHaveBeenCalledTimes(50);
    // 50, not 51: the failed 50th write is not re-attempted by the runEnd
    // flush, so the failure is reported once instead of twice (AYC-904).
    expect(createToolResult).toHaveBeenCalledTimes(50);
    const ownedIds = cleanup.mock.calls[0][1] as Set<UUID>;
    expect(ownedIds.size).toBe(100);
    for (const [command] of save.mock.calls) {
      expect(ownedIds.has(command.message.id as UUID)).toBe(true);
    }
    for (const [command] of createToolResult.mock.calls.slice(0, 49)) {
      expect(ownedIds.has(command.id as UUID)).toBe(true);
    }
    expect(ownedIds.has(createToolResult.mock.calls[49][0].id as UUID)).toBe(
      false,
    );
  });

  it('includes MCP integration metadata in streamed and persisted tool calls', async () => {
    const originalToolName = 'search_municipal_records';
    const integration = {
      id: integrationId,
      name: 'Municipal Records',
      logoUrl: 'https://example.com/municipal-records.svg',
    };
    const backendTool = new McpIntegrationTool(
      new McpTool(
        originalToolName,
        'Search municipal records',
        { type: 'object' },
        integrationId,
      ),
      false,
      integration.name,
      integration.logoUrl,
    );
    const toolName = backendTool.name;
    const runtimeTool = {
      name: toolName,
      description: 'Search municipal records',
      parameters: { type: 'object' },
      execute: jest.fn().mockResolvedValue('Record found'),
    };
    const { useCase, save } = buildHarness({
      backendTools: [backendTool],
      runtimeTools: [runtimeTool],
      turns: [
        toolCallTurn({ id: 'records-1', name: toolName, input: {} }),
        textTurn('I found the record.'),
      ],
    });

    const items = await drain(await useCase.execute(userCommand()));

    const streamedToolUse = items
      .filter(
        (item): item is AssistantMessage => item instanceof AssistantMessage,
      )
      .flatMap((message) => message.content)
      .find(
        (content): content is ToolUseMessageContent =>
          content instanceof ToolUseMessageContent,
      );
    const persistedToolUse = (
      save.mock.calls[0][0].message as AssistantMessage
    ).content.find(
      (content): content is ToolUseMessageContent =>
        content instanceof ToolUseMessageContent,
    );
    expect([
      streamedToolUse?.integration,
      persistedToolUse?.integration,
    ]).toEqual([integration, integration]);
  });

  it('includes metadata for an MCP tool added by skill activation', async () => {
    const originalToolName = 'search_procurement_system';
    const integration = {
      id: integrationId,
      name: 'Procurement System',
      logoUrl: 'https://example.com/procurement-system.svg',
    };
    const activateBackendTool = {
      name: 'activate_skill',
    } as unknown as BackendTool;
    const activatedBackendTool = new McpIntegrationTool(
      new McpTool(
        originalToolName,
        'Search procurement notices',
        { type: 'object' },
        integrationId,
      ),
      false,
      integration.name,
      integration.logoUrl,
    );
    const toolName = activatedBackendTool.name;
    const activateRuntimeTool = {
      name: 'activate_skill',
      description: 'Activate a skill',
      parameters: { type: 'object' },
      execute: jest.fn().mockResolvedValue('Skill activated'),
    };
    const activatedRuntimeTool = {
      name: toolName,
      description: 'Search procurement notices',
      parameters: { type: 'object' },
      execute: jest.fn().mockResolvedValue('Notice found'),
    };
    const { useCase, save } = buildHarness({
      backendTools: [activateBackendTool],
      runtimeTools: [activateRuntimeTool],
      rebuiltBackendTools: [activateBackendTool, activatedBackendTool],
      rebuiltRuntimeTools: [activateRuntimeTool, activatedRuntimeTool],
      turns: [
        toolCallTurn({ id: 'activate-1', name: 'activate_skill', input: {} }),
        toolCallTurn({ id: 'procurement-1', name: toolName, input: {} }),
        textTurn('I found the procurement notice.'),
      ],
    });

    const items = await drain(await useCase.execute(userCommand()));

    const streamedToolUse = items
      .filter(
        (item): item is AssistantMessage => item instanceof AssistantMessage,
      )
      .flatMap((message) => message.content)
      .find(
        (content): content is ToolUseMessageContent =>
          content instanceof ToolUseMessageContent && content.name === toolName,
      );
    const persistedToolUse = save.mock.calls
      .map((call) => call[0].message as AssistantMessage)
      .flatMap((message) => message.content)
      .find(
        (content): content is ToolUseMessageContent =>
          content instanceof ToolUseMessageContent && content.name === toolName,
      );
    expect([
      streamedToolUse?.integration,
      persistedToolUse?.integration,
    ]).toEqual([integration, integration]);
  });

  it('executes a backend sibling when accepting a historical chart result', async () => {
    const displayTool = new BarChartTool();
    const searchTool = new InternetSearchTool();
    const lastMessage = {
      content: [
        new ToolUseMessageContent('chart-1', 'bar_chart', { title: 'Budget' }),
        new ToolUseMessageContent('search-1', 'internet_search', {
          query: 'Berlin budget 2026',
        }),
      ],
    } as unknown as Message;
    const executeTool = jest.fn().mockResolvedValue('Berlin budget results');
    const collector = new ToolResultCollectorService(
      { execute: executeTool } as never,
      { execute: jest.fn() } as never,
      { get: jest.fn().mockReturnValue(userId) } as never,
      { emitAsync: jest.fn().mockResolvedValue([]) } as never,
    );
    const { useCase, createSeedToolResult } = buildHarness({
      backendTools: [displayTool, searchTool],
      lastMessage,
      toolResultCollector: collector,
    });
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunToolResultInput('chart-1', 'bar_chart', 'Chart displayed'),
    });

    await drain(await useCase.execute(command));

    const persisted = createSeedToolResult.mock.calls[0][0] as {
      content: Array<{ toolId: string; result: string }>;
    };
    expect(persisted.content).toEqual([
      expect.objectContaining({ toolId: 'chart-1', result: 'Chart displayed' }),
      expect.objectContaining({
        toolId: 'search-1',
        result: 'Berlin budget results',
      }),
    ]);
    expect(executeTool).toHaveBeenCalledTimes(1);
  });

  it('does not execute stale pending tools when accepting a new user message', async () => {
    const displayTool = new BarChartTool();
    const searchTool = new InternetSearchTool();
    const lastMessage = {
      content: [
        new ToolUseMessageContent('chart-1', 'bar_chart', { title: 'Budget' }),
        new ToolUseMessageContent('search-1', 'internet_search', {
          query: 'Berlin budget 2026',
        }),
      ],
    } as unknown as Message;
    const executeTool = jest.fn().mockResolvedValue('Berlin budget results');
    const collector = new ToolResultCollectorService(
      { execute: executeTool } as never,
      { execute: jest.fn() } as never,
      { get: jest.fn().mockReturnValue(userId) } as never,
      { emitAsync: jest.fn().mockResolvedValue([]) } as never,
    );
    const { useCase } = buildHarness({
      backendTools: [displayTool, searchTool],
      lastMessage,
      toolResultCollector: collector,
    });

    const items = await drain(
      await useCase.execute(userCommand(new RunUserInput('What comes next?'))),
    );

    expect(executeTool).not.toHaveBeenCalled();
    expect(items[0]).toBeInstanceOf(UserMessage);
  });

  it('executes a host-assembled hybrid once and continues with its acknowledgement', async () => {
    const executeTool = jest.fn().mockResolvedValue('raw document result');
    const document = new CreateDocumentTool();
    const { useCase, provider } = buildHarness({
      backendTools: [document],
      backendToolAdapter: realBackendToolAdapter(executeTool),
      turns: [
        toolCallTurn({
          id: 'document-1',
          name: document.name,
          input: {
            title: 'Budget report',
            content: '<p>Budget details</p>',
          },
        }),
        textTurn('The document is ready.'),
      ],
    });

    await drain(await useCase.execute(userCommand()));

    expect(executeTool).toHaveBeenCalledTimes(1);
    expect(provider.requests[1].messages.at(-1)).toMatchObject({
      role: 'tool_result',
      content: [
        expect.objectContaining({
          result: 'Tool has been displayed successfully',
        }),
      ],
    });
  });

  it('retries an invalid chart when mixed with a terminal host widget', async () => {
    const executeTool = jest.fn();
    const email = new SendEmailTool();
    const chart = new BarChartTool();
    const { useCase, provider } = buildHarness({
      backendTools: [email, chart],
      backendToolAdapter: realBackendToolAdapter(executeTool),
      turns: [
        [
          {
            toolCallDeltas: [
              {
                index: 0,
                id: 'email-1',
                name: email.name,
                argumentsDelta:
                  '{"subject":"Budget","body":"Review it","to":"budget@example.org"}',
              },
              {
                index: 1,
                id: 'chart-1',
                name: chart.name,
                argumentsDelta: '{"chartTitle":"Incomplete"}',
              },
            ],
          },
          { finishReason: 'tool_calls' },
        ],
        textTurn('Please provide the missing chart data.'),
      ],
    });

    await drain(await useCase.execute(userCommand()));

    expect(provider.requests).toHaveLength(2);
    expect(executeTool).not.toHaveBeenCalled();
  });

  it('continues after persisting a chart acknowledgement', async () => {
    const displayTool = {
      name: 'bar_chart',
      description: 'Display a bar chart',
      parameters: { type: 'object' },
      execute: jest.fn().mockReturnValue({
        result: 'Tool has been displayed successfully',
        isError: false,
      }),
    };
    const { useCase, provider } = buildHarness({
      backendTools: [displayTool as unknown as BackendTool],
      runtimeTools: [displayTool],
      turns: [
        toolCallTurn({
          id: 'chart-1',
          name: 'bar_chart',
          input: { title: 'Budget' },
        }),
        textTurn('The chart summarizes the budget increase.'),
      ],
    });

    const items = await drain(await useCase.execute(userCommand()));

    const toolResult = items.find(
      (item): item is ToolResultMessage => item instanceof ToolResultMessage,
    );
    expect(toolResult?.content).toEqual([
      expect.objectContaining({
        toolId: 'chart-1',
        toolName: 'bar_chart',
        result: 'Tool has been displayed successfully',
      }),
    ]);
    expect(displayTool.execute).toHaveBeenCalledTimes(1);
    expect(provider.requests).toHaveLength(2);
  });

  it.each([
    'send_email',
    'create_calendar_event',
    'create_skill',
    'edit_skill',
  ])('terminates after the %s widget tool phase', async (name) => {
    const terminalTool = {
      name,
      description: 'Request external user interaction',
      parameters: { type: 'object' },
    };
    const { useCase, provider } = buildHarness({
      backendTools: [terminalTool as unknown as BackendTool],
      runtimeTools: [terminalTool],
      turns: [toolCallTurn({ id: 'external-1', name, input: {} })],
    });

    await drain(await useCase.execute(userCommand()));

    expect(provider.requests).toHaveLength(1);
  });

  it('emits tool usage for an executable tool invocation', async () => {
    const executableTool = {
      name: 'internet_search',
      description: 'search',
      parameters: { type: 'object' },
      execute: jest.fn().mockResolvedValue('Berlin budget results'),
    };
    const { useCase, emitAsync } = buildHarness({
      runtimeTools: [executableTool],
      turns: [
        toolCallTurn({
          id: 'search-1',
          name: 'internet_search',
          input: { query: 'Berlin budget 2026' },
        }),
        textTurn('The budget results are ready.'),
      ],
    });

    await drain(await useCase.execute(userCommand()));

    expect(emitAsync).toHaveBeenCalledWith(
      ToolUsedEvent.EVENT_NAME,
      new ToolUsedEvent(userId, orgId, 'internet_search'),
    );
  });

  it('re-applies the context budget before every inference iteration', async () => {
    const echo = {
      name: 'echo',
      description: 'echo',
      parameters: { type: 'object' },
      execute: jest.fn().mockResolvedValue('echoed'),
    };
    const { useCase, countTools, provider } = buildHarness({
      runtimeTools: [echo],
      turns: [
        toolCallTurn({ id: 'echo-1', name: 'echo', input: { value: 'hi' } }),
        textTurn('Done'),
      ],
    });

    await drain(await useCase.execute(userCommand()));

    expect(provider.requests).toHaveLength(2);
    expect(
      provider.requests[1].messages.some(
        (message) => message.role === 'tool_result',
      ),
    ).toBe(true);
    expect(countTools).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'echo' }),
    ]);
  });

  it('materializes persisted history for the selected model', async () => {
    const { useCase, materializeHistory } = buildHarness({
      contextWindowSize: CONFIGURED_CONTEXT_WINDOW_SIZE,
    });

    await drain(await useCase.execute(userCommand()));

    expect(materializeHistory).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          model: expect.objectContaining({
            contextWindowSize: CONFIGURED_CONTEXT_WINDOW_SIZE,
          }),
        }),
      }),
    );
  });

  it('materializes persisted history for a model without a configured window', async () => {
    const { useCase, materializeHistory } = buildHarness();

    await drain(await useCase.execute(userCommand()));

    expect(materializeHistory).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          model: expect.objectContaining({ provider: 'anthropic' }),
        }),
      }),
    );
  });

  it('accepts a latest turn that fits next to the instructions and tools', async () => {
    const { useCase, provider } = buildHarness({
      contextWindowSize: CONFIGURED_CONTEXT_WINDOW_SIZE,
      tokensPerMessage: Math.floor((CONFIGURED_CONTEXT_WINDOW_SIZE * 0.9) / 2),
    });

    await drain(await useCase.execute(userCommand()));

    expect(provider.requests).toHaveLength(1);
  });

  it('retries with less history after the provider rejects the request as too long', async () => {
    const requests: ProviderRequest[] = [];
    const { useCase, materializeHistory } = buildHarness({
      contextWindowSize: 40,
      tokensPerMessage: 4,
      providerStream: async function* (request) {
        requests.push({ ...request, messages: [...request.messages] });
        if (requests.length === 1) {
          throw new ModelProviderError({
            kind: 'rejection',
            stage: 'stream_establishment',
            upstreamStatus: 400,
            rejectionReason: 'context_length_exceeded',
            contextOverflowTokens: 2,
            cause: new Error('prompt is too long: 202 tokens > 200 maximum'),
          });
        }
        yield { textDelta: 'Fits now', finishReason: 'stop' };
      },
    });
    const text = (role: 'user' | 'assistant', value: string) => ({
      role,
      content: [{ type: 'text' as const, text: value }],
    });
    materializeHistory.mockResolvedValue([
      text('user', 'first'),
      text('assistant', 'one'),
      text('user', 'second'),
      text('assistant', 'two'),
      text('user', 'third'),
    ]);

    const items = await drain(await useCase.execute(userCommand()));

    expect(requests).toHaveLength(2);
    expect(requests[1].messages).toEqual(requests[0].messages.slice(2));
    expect(JSON.stringify(items)).toContain('Fits now');
  });

  it('does not call the provider when the latest turn exceeds the context window', async () => {
    const { useCase, provider } = buildHarness({
      contextWindowSize: CONFIGURED_CONTEXT_WINDOW_SIZE,
      tokensPerMessage: CONFIGURED_CONTEXT_WINDOW_SIZE + 1,
    });

    await expect(
      drain(await useCase.execute(userCommand())),
    ).rejects.toBeInstanceOf(RunContextBudgetExceededError);
    expect(provider.requests).toHaveLength(0);
  });

  it('cleans up trailing non-assistant messages when the run fails', async () => {
    const { useCase, cleanup } = buildHarness({ providerRejects: true });

    await expect(drain(await useCase.execute(userCommand()))).rejects.toThrow();
    expect(cleanup).toHaveBeenCalledWith(threadId, expect.any(Set));
  });

  it('rejects a tool-result input with no pending tool call', async () => {
    const { useCase } = buildHarness();
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunToolResultInput('t1', 'search', 'result'),
    });
    // the (empty) thread has no assistant tool_use to attach the result to;
    // the error surfaces when the stream is drained
    await expect(drain(await useCase.execute(command))).rejects.toThrow(
      /No pending tool call/i,
    );
  });

  it('aborts without an error when the thread disappears while seeding a tool result', async () => {
    const lastMessage = {
      content: [
        new ToolUseMessageContent('chart-1', 'bar_chart', { title: 'Budget' }),
      ],
    } as unknown as Message;
    const collector = {
      collectToolResults: jest.fn().mockResolvedValue({
        contents: [
          new ToolResultMessageContent(
            'chart-1',
            'bar_chart',
            'Chart displayed',
          ),
        ],
        piiMasks: null,
      }),
    } as unknown as ToolResultCollectorService;
    const { useCase, createSeedToolResult, provider, cleanup } = buildHarness({
      lastMessage,
      toolResultCollector: collector,
    });
    createSeedToolResult.mockResolvedValue(null);
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunToolResultInput('chart-1', 'bar_chart', 'Chart displayed'),
    });

    const stream = await useCase.execute(command);
    const result = await stream.next();

    expect(result).toEqual({ done: true, value: 'aborted' });
    expect(provider.requests).toHaveLength(0);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('anonymizes a display result and uses the pending tool name before persistence', async () => {
    const lastMessage = {
      content: [
        new ToolUseMessageContent('chart-1', 'bar_chart', { title: 'Budget' }),
      ],
    } as unknown as Message;
    const collectToolResults = jest.fn(
      ({ input }: { input: RunToolResultInput }) => ({
        contents: [
          new ToolResultMessageContent(
            input.toolId,
            input.toolName,
            input.result,
          ),
        ],
        piiMasks: null,
      }),
    );
    const { useCase, createSeedToolResult } = buildHarness({
      anonymous: true,
      lastMessage,
      toolResultCollector: { collectToolResults } as never,
    });
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunToolResultInput(
        'chart-1',
        'forged_tool_name',
        'Chart for Jane Doe',
      ),
    });

    const items = await drain(await useCase.execute(command));

    expect(collectToolResults.mock.calls[0][0].input).toMatchObject({
      toolId: 'chart-1',
      toolName: 'bar_chart',
      result: 'Hi {{pii:PERSON_1}}',
    });
    expect(createSeedToolResult.mock.calls[0][0].content[0]).toMatchObject({
      toolName: 'bar_chart',
      result: 'Hi {{pii:PERSON_1}}',
    });
    expect(items[0]).toBeInstanceOf(RunPiiMasksUpdate);
  });

  describe('a long posted result', () => {
    const lastMessage = {
      content: [
        new ToolUseMessageContent('read-1', ToolType.OUTLOOK_READ_EMAIL, {}),
      ],
    } as unknown as Message;
    const echoResult = jest.fn(({ input }: { input: RunToolResultInput }) => ({
      contents: [
        new ToolResultMessageContent(
          input.toolId,
          input.toolName,
          input.result,
        ),
      ],
      piiMasks: null,
    }));

    function posted(result: string) {
      return new ExecuteRunCommand({
        profile: { id: 'chat' },
        threadId,
        input: new RunToolResultInput(
          'read-1',
          ToolType.OUTLOOK_READ_EMAIL,
          result,
        ),
      });
    }

    it('is cut to the tool result limit like a backend result', async () => {
      const { useCase, createSeedToolResult } = buildHarness({
        lastMessage,
        toolResultCollector: { collectToolResults: echoResult } as never,
      });

      await drain(
        await useCase.execute(posted('x'.repeat(MAX_TOOL_RESULT_LENGTH + 1))),
      );

      expect(createSeedToolResult.mock.calls[0][0].content[0].result).toBe(
        `${'x'.repeat(MAX_TOOL_RESULT_LENGTH)}\n[result truncated]`,
      );
    });

    it('is cut to the anonymous limit before it reaches the anonymizer', async () => {
      const { useCase, anonymize, createSeedToolResult } = buildHarness({
        anonymous: true,
        lastMessage,
        toolResultCollector: { collectToolResults: echoResult } as never,
      });

      await drain(
        await useCase.execute(
          posted('x'.repeat(MAX_ANONYMOUS_TOOL_RESULT_LENGTH + 1)),
        ),
      );

      expect(anonymize.mock.calls[0][0].text).toHaveLength(
        MAX_ANONYMOUS_TOOL_RESULT_LENGTH,
      );
      expect(createSeedToolResult.mock.calls[0][0].content[0].result).toBe(
        'Hi {{pii:PERSON_1}}\n[result truncated]',
      );
    });
  });

  it('anonymizes the user message and streams the mask dictionary first', async () => {
    const { useCase, anonymize } = buildHarness({ anonymous: true });

    const items = await drain(await useCase.execute(userCommand()));

    expect(anonymize).toHaveBeenCalledTimes(1);
    // masks are streamed before the (redacted) user message
    expect(items[0]).toBeInstanceOf(RunPiiMasksUpdate);
    expect(items[1]).toMatchObject({ id: 'user-msg' });
  });

  it('preserves oversize validation and sends no unanonymized text', async () => {
    const { useCase, anonymize, createUser, provider } = buildHarness({
      anonymous: true,
    });
    const inputTooLongError = new AnonymizationInputTooLongError(
      30_001,
      30_000,
    );
    anonymize.mockRejectedValue(inputTooLongError);

    const generator = await useCase.execute(
      userCommand(new RunUserInput('A'.repeat(30_001))),
    );

    await expect(drain(generator)).rejects.toBe(inputTooLongError);
    expect(createUser).not.toHaveBeenCalled();
    expect(provider.requests).toHaveLength(0);
  });

  it('preserves classified anonymization outages and sends no unanonymized text', async () => {
    const { useCase, anonymize, createUser, provider } = buildHarness({
      anonymous: true,
    });
    const timeout = new ProviderTimeoutError(
      { provider: 'anonymize', underlyingCode: 'ETIMEDOUT' },
      new Error('request timed out'),
    );
    anonymize.mockRejectedValue(timeout);

    const generator = await useCase.execute(userCommand());

    await expect(drain(generator)).rejects.toBe(timeout);
    expect(createUser).not.toHaveBeenCalled();
    expect(provider.requests).toHaveLength(0);
  });

  it('keeps generic engine failures in the privacy-safe run group', async () => {
    const { useCase, anonymize, createUser, provider } = buildHarness({
      anonymous: true,
    });
    const engineFailure = new AnonymizationFailedError('invalid request');
    anonymize.mockRejectedValue(engineFailure);

    const generator = await useCase.execute(userCommand());
    const error: unknown = await drain(generator).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(RunAnonymizationUnavailableError);
    expect(error).toMatchObject({
      name: 'RunAnonymizationUnavailableError',
      code: 'RUN_ANONYMIZATION_UNAVAILABLE',
      cause: engineFailure,
    });
    expect(createUser).not.toHaveBeenCalled();
    expect(provider.requests).toHaveLength(0);
  });

  it('preserves thread-mask grouping while keeping the privacy-safe run contract', async () => {
    const { useCase, anonymize, createUser, provider } = buildHarness({
      anonymous: true,
    });
    const maskFailure = new ThreadPiiMaskAnonymizationError(
      'new_masks_persistence',
      { textLength: 2, newMaskCount: 1, databaseCode: '23505' },
      new Error('sensitive database detail'),
    );
    anonymize.mockRejectedValue(maskFailure);

    const generator = await useCase.execute(userCommand());
    const error: unknown = await drain(generator).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(RunAnonymizationUnavailableError);
    expect(error).toMatchObject({
      name: 'THREAD_PII_MASK_PERSISTENCE_FAILED',
      code: 'RUN_ANONYMIZATION_UNAVAILABLE',
      cause: maskFailure,
    });
    expect(createUser).not.toHaveBeenCalled();
    expect(provider.requests).toHaveLength(0);
  });

  it('aborts without an error when the thread disappears while persisting user-message masks', async () => {
    const { useCase, anonymize, createUser, provider, cleanup } = buildHarness({
      anonymous: true,
    });
    anonymize.mockRejectedValue(new ThreadPiiMaskThreadMissingError(threadId));

    const stream = await useCase.execute(userCommand());
    const result = await stream.next();

    expect(result).toEqual({ done: true, value: 'aborted' });
    expect(createUser).not.toHaveBeenCalled();
    expect(provider.requests).toHaveLength(0);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('aborts without an error when the thread disappears while persisting tool-result masks', async () => {
    const lastMessage = {
      content: [
        new ToolUseMessageContent('chart-1', 'bar_chart', { title: 'Budget' }),
      ],
    } as unknown as Message;
    const collectToolResults = jest
      .fn()
      .mockRejectedValue(new ThreadPiiMaskThreadMissingError(threadId));
    const { useCase, createSeedToolResult, provider, cleanup } = buildHarness({
      anonymous: true,
      lastMessage,
      toolResultCollector: { collectToolResults } as never,
    });
    const command = new ExecuteRunCommand({
      profile: { id: 'chat' },
      threadId,
      input: new RunToolResultInput('chart-1', 'bar_chart', 'Chart for Jane'),
    });

    const stream = await useCase.execute(command);
    const result = await stream.next();

    expect(result).toEqual({ done: true, value: 'aborted' });
    expect(createSeedToolResult).not.toHaveBeenCalled();
    expect(provider.requests).toHaveLength(0);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it("runs with the tools and instructions of the command's profile", async () => {
    const { useCase, resolveProfile, profileContribute, provider } =
      buildHarness({ backendTools: [new SendEmailTool()] });

    await drain(await useCase.execute(userCommand()));

    expect(resolveProfile).toHaveBeenCalledWith('chat');
    expect(profileContribute).toHaveBeenCalledWith(
      expect.objectContaining({
        thread: expect.objectContaining({ id: threadId }),
      }),
      {
        reservedToolNames: new Set(),
        loadableToolNames: new Set(),
        capabilityCatalog: [],
      },
    );
    expect(provider.requests[0].instructions).toBe('system prompt');
  });

  it('activates a requested skill before the run and folds in its instructions', async () => {
    const { useCase, activateSkillOnThread, createUser, profileContribute } =
      buildHarness();

    const command = userCommand(
      new RunUserInput('Hi', [], 'skill-1' as unknown as UUID),
    );
    await drain(await useCase.execute(command));

    expect(activateSkillOnThread).toHaveBeenCalledWith(
      expect.objectContaining({ skillId: 'skill-1' }),
    );
    // the skill instructions are folded into the created user message
    expect(createUser.mock.calls[0][0]).toMatchObject({
      skillInstructions: 'Be a helpful clerk',
    });
    expect(profileContribute).toHaveBeenCalledWith(
      expect.objectContaining({ activatedSkillName: 'Clerk' }),
      expect.anything(),
    );
  });

  it('accepts a skill-only quick action without text or images', async () => {
    const { useCase, createUser } = buildHarness();
    const command = userCommand(
      new RunUserInput('', [], 'skill-1' as unknown as UUID),
    );

    await drain(await useCase.execute(command));

    expect(createUser.mock.calls[0][0]).toMatchObject({
      text: '',
      pendingImages: [],
      skillInstructions: 'Be a helpful clerk',
    });
  });

  it('activates a workspace skill quick action through the regular resource attachment flow', async () => {
    const projectSkillId = randomUUID();
    const {
      useCase,
      activateSkillOnThread,
      provider,
      workspaceContextFetch,
      createUser,
    } = buildHarness({
      workspaceId: randomUUID(),
      workspaceSkills: [
        {
          id: projectSkillId,
          name: 'Permit Review',
          instructions: 'Review the permit.',
        } as BackendSkill,
      ],
    });

    activateSkillOnThread.mockResolvedValue({
      instructions: 'Review the permit.',
      skillName: 'Permit Review',
    });
    const command = userCommand(new RunUserInput('Hi', [], projectSkillId));

    await drain(await useCase.execute(command));
    expect(activateSkillOnThread).toHaveBeenCalledWith(
      expect.objectContaining({ skillId: projectSkillId }),
    );
    expect(workspaceContextFetch).toHaveBeenCalledTimes(1);
    expect(provider.requests).toHaveLength(1);
    expect(createUser.mock.calls[0][0]).toMatchObject({
      skillInstructions: 'Review the permit.',
    });
  });

  describe('with tool calls awaiting confirmation', () => {
    const integration = {
      id: integrationId,
      name: 'Ratsinformationssystem',
      logoUrl: null,
    };
    const meetings = councilTool('search_meetings');
    const minutes = councilTool('publish_minutes');
    const search = new InternetSearchTool();
    const chart = new BarChartTool();
    const tools = [meetings, minutes, search, chart];

    function councilTool(upstreamName: string): McpIntegrationTool {
      return new McpIntegrationTool(
        new McpTool(
          upstreamName,
          'Council tool',
          { type: 'object' },
          integrationId,
        ),
        false,
        integration.name,
        integration.logoUrl,
      );
    }

    function awaitingCall(
      id: string,
      tool: McpIntegrationTool,
      params: Record<string, unknown>,
    ): ToolUseMessageContent {
      return new ToolUseMessageContent(
        id,
        tool.name,
        params,
        null,
        integration,
        undefined,
        true,
      );
    }

    // Two MCP calls held for confirmation next to a backend tool and a widget.
    function pausedTurn(): AssistantMessage {
      return new AssistantMessage({
        threadId,
        content: [
          awaitingCall('meetings-1', meetings, { committee: 'Bauausschuss' }),
          awaitingCall('minutes-1', minutes, { meetingId: 'm-42' }),
          new ToolUseMessageContent('search-1', search.name, {
            query: 'Bauausschuss Tagesordnung',
          }),
          new ToolUseMessageContent('chart-1', chart.name, {
            chartTitle: 'Sitzungen pro Jahr',
            xAxis: ['2025', '2026'],
            yAxis: [{ label: 'Sitzungen', values: [11, 12] }],
            insight: 'Der Ausschuss tagt monatlich.',
          }),
        ],
      });
    }

    function harnessWithCollector(executeTool: jest.Mock) {
      return buildHarness({
        backendTools: tools,
        lastMessage: pausedTurn(),
        toolResultCollector: new ToolResultCollectorService(
          { execute: executeTool } as never,
          { execute: jest.fn() } as never,
          { get: jest.fn().mockReturnValue(userId) } as never,
          { emitAsync: jest.fn().mockResolvedValue([]) } as never,
        ),
      });
    }

    function decide(...decisions: RunToolCallDecision[]): ExecuteRunCommand {
      return new ExecuteRunCommand({
        profile: { id: 'chat' },
        threadId,
        input: new RunToolDecisionsInput(decisions),
      });
    }

    const confirmMeetings = {
      toolCallId: 'meetings-1',
      approved: true,
      alwaysAllow: false,
    };
    const rejectMinutes = {
      toolCallId: 'minutes-1',
      approved: false,
      alwaysAllow: false,
    };

    it('runs the confirmed call once, never the rejected one, settles siblings once and continues with every result', async () => {
      const executeTool = jest.fn().mockResolvedValue('3 Sitzungen gefunden');
      const { useCase, createSeedToolResult, provider, materializeHistory } =
        harnessWithCollector(executeTool);

      await drain(
        await useCase.execute(decide(confirmMeetings, rejectMinutes)),
      );

      expect(executeTool.mock.calls.map(([command]) => command.tool)).toEqual([
        meetings,
        search,
      ]);
      const persisted = (
        createSeedToolResult.mock.calls[0][0] as {
          content: ToolResultMessageContent[];
        }
      ).content;
      expect(persisted).toEqual([
        expect.objectContaining({
          toolId: 'meetings-1',
          result: '3 Sitzungen gefunden',
          decision: ToolCallDecision.CONFIRMED,
        }),
        expect.objectContaining({
          toolId: 'minutes-1',
          result: 'The user rejected this tool call.',
          decision: ToolCallDecision.REJECTED,
        }),
        expect.objectContaining({
          toolId: 'search-1',
          result: '3 Sitzungen gefunden',
        }),
        expect.objectContaining({
          toolId: 'chart-1',
          result: 'Tool has been displayed successfully',
        }),
      ]);
      expect(provider.requests).toHaveLength(1);
      const history = materializeHistory.mock.calls[0][0].messages as Message[];
      expect(history.at(-1)?.content).toEqual(persisted);
    });

    it.each([
      ['a call without a decision', [confirmMeetings]],
      [
        'a call decided twice',
        [
          confirmMeetings,
          rejectMinutes,
          { ...confirmMeetings, approved: false },
        ],
      ],
      [
        'a decision for an unknown or already answered call',
        [
          confirmMeetings,
          rejectMinutes,
          {
            toolCallId: 'call-from-an-earlier-turn',
            approved: true,
            alwaysAllow: false,
          },
        ],
      ],
      [
        'a decision for a call that did not require confirmation',
        [
          confirmMeetings,
          rejectMinutes,
          { toolCallId: 'search-1', approved: true, alwaysAllow: false },
        ],
      ],
    ])(
      'refuses %s and persists nothing',
      async (_case, decisions: RunToolCallDecision[]) => {
        const executeTool = jest.fn();
        const { useCase, createSeedToolResult, allowTool, provider } =
          harnessWithCollector(executeTool);

        await expect(
          useCase.execute(
            decide(
              ...decisions.map((decision) => ({
                ...decision,
                alwaysAllow: true,
              })),
            ),
          ),
        ).rejects.toBeInstanceOf(RunInvalidInputError);

        expect(executeTool).not.toHaveBeenCalled();
        expect(createSeedToolResult).not.toHaveBeenCalled();
        expect(allowTool).not.toHaveBeenCalled();
        expect(provider.requests).toHaveLength(0);
      },
    );

    it('refuses a client tool result that would run the calls awaiting confirmation unconfirmed', async () => {
      const executeTool = jest.fn();
      const { useCase, createSeedToolResult } =
        harnessWithCollector(executeTool);
      const command = new ExecuteRunCommand({
        profile: { id: 'chat' },
        threadId,
        input: new RunToolResultInput('chart-1', chart.name, 'Chart displayed'),
      });

      await expect(useCase.execute(command)).rejects.toBeInstanceOf(
        RunInvalidInputError,
      );
      expect(executeTool).not.toHaveBeenCalled();
      expect(createSeedToolResult).not.toHaveBeenCalled();
    });

    it('always allows only the confirmed tool, before the run assembles its tools', async () => {
      const { useCase, allowTool, profileContribute } = harnessWithCollector(
        jest.fn().mockResolvedValue('3 Sitzungen gefunden'),
      );

      await drain(
        await useCase.execute(
          decide(
            { ...confirmMeetings, alwaysAllow: true },
            { ...rejectMinutes, alwaysAllow: true },
          ),
        ),
      );

      expect(allowTool.mock.calls).toEqual([
        [new AllowMcpToolCommand(integrationId, 'search_meetings')],
      ]);
      expect(allowTool.mock.invocationCallOrder[0]).toBeLessThan(
        profileContribute.mock.invocationCallOrder[0],
      );
    });

    it('continues when the integration of an always-allowed tool was deleted', async () => {
      const { useCase, allowTool, createSeedToolResult, provider } =
        harnessWithCollector(jest.fn().mockResolvedValue('3 Sitzungen'));
      allowTool.mockRejectedValue(
        new McpIntegrationNotFoundError(integrationId),
      );

      await drain(
        await useCase.execute(
          decide({ ...confirmMeetings, alwaysAllow: true }, rejectMinutes),
        ),
      );

      expect(createSeedToolResult).toHaveBeenCalledTimes(1);
      expect(provider.requests).toHaveLength(1);
    });

    it('rejects the calls and runs no sibling before saving a new user message sent instead of deciding', async () => {
      const executeTool = jest.fn().mockResolvedValue('Tagesordnung gefunden');
      const { useCase, createSeedToolResult, createUser } =
        harnessWithCollector(executeTool);

      const items = await drain(
        await useCase.execute(
          userCommand(new RunUserInput('Nimm lieber die Sitzung vom Montag')),
        ),
      );

      expect(items[0]).toBeInstanceOf(ToolResultMessage);
      expect((items[0] as ToolResultMessage).content).toEqual([
        expect.objectContaining({
          toolId: 'meetings-1',
          decision: ToolCallDecision.REJECTED,
        }),
        expect.objectContaining({
          toolId: 'minutes-1',
          decision: ToolCallDecision.REJECTED,
        }),
        expect.objectContaining({
          toolId: 'search-1',
          result: expect.stringMatching(/not run/),
          decision: undefined,
        }),
        expect.objectContaining({
          toolId: 'chart-1',
          result: expect.stringMatching(/not run/),
          decision: undefined,
        }),
      ]);
      expect(items[1]).toBeInstanceOf(UserMessage);
      expect(createSeedToolResult.mock.invocationCallOrder[0]).toBeLessThan(
        createUser.mock.invocationCallOrder[0],
      );
      // A failed run rolls these results back, so nothing may have run.
      expect(executeTool).not.toHaveBeenCalled();
    });

    it('rolls back the rejections with the new user message when its run fails, so the calls await confirmation again', async () => {
      const { useCase, cleanup, createSeedToolResult } = buildHarness({
        backendTools: tools,
        lastMessage: pausedTurn(),
        providerRejects: true,
        toolResultCollector: new ToolResultCollectorService(
          { execute: jest.fn().mockResolvedValue('Tagesordnung') } as never,
          { execute: jest.fn() } as never,
          { get: jest.fn().mockReturnValue(userId) } as never,
          { emitAsync: jest.fn().mockResolvedValue([]) } as never,
        ),
      });

      await expect(
        drain(await useCase.execute(userCommand())),
      ).rejects.toThrow();

      const rejections = (await createSeedToolResult.mock.results[0]
        .value) as ToolResultMessage;
      expect(cleanup).toHaveBeenCalledWith(
        threadId,
        new Set([rejections.id, 'user-msg']),
      );
    });
  });

  describe('a call awaiting a client result', () => {
    const mailJson = JSON.stringify({
      subject: 'Antrag auf Fristverlängerung',
      from: 'buerger@example.org',
      body: 'Bitte verlängern Sie die Frist bis zum 30. November.',
    });

    function buildClientResultHarness(
      backendTools: BackendTool[],
      turns: readonly (readonly ProviderChunk[])[],
      executeTool = jest.fn(),
    ) {
      const toolResultCollector = new ToolResultCollectorService(
        { execute: executeTool } as never,
        { execute: jest.fn() } as never,
        { get: jest.fn().mockReturnValue(userId) } as never,
        { emitAsync: jest.fn().mockResolvedValue([]) } as never,
      );
      const harness = buildHarness({
        backendTools,
        backendToolAdapter: realBackendToolAdapter(executeTool),
        toolResultCollector,
        turns,
      });
      const materializer = new RealRuntimeHistoryMaterializer(
        new MapMessagesToInferenceUseCase({} as never),
      );
      harness.materializeHistory.mockImplementation(
        (
          params: Parameters<RealRuntimeHistoryMaterializer['materialize']>[0],
        ) => materializer.materialize(params),
      );
      return harness;
    }

    async function threadOf(findThread: jest.Mock): Promise<Thread> {
      const { thread } = (await findThread()) as { thread: Thread };
      thread.getLastMessage = () => thread.messages.at(-1);
      return thread;
    }

    function postedResult(toolId: string, result = mailJson) {
      return new ExecuteRunCommand({
        profile: { id: 'chat' },
        threadId,
        input: new RunToolResultInput(
          toolId,
          ToolType.OUTLOOK_READ_EMAIL,
          result,
        ),
      });
    }

    it('ends the run on outlook__read_email without storing or streaming a result, so the call stays open', async () => {
      const { useCase, provider, findThread, createToolResult } =
        buildClientResultHarness(
          [new OutlookReadEmailTool()],
          [
            toolCallTurn({
              id: 'read-1',
              name: ToolType.OUTLOOK_READ_EMAIL,
              input: {},
            }),
          ],
        );
      const thread = await threadOf(findThread);

      const items = await drain(await useCase.execute(userCommand()));

      expect(provider.requests).toHaveLength(1);
      expect(createToolResult).not.toHaveBeenCalled();
      expect(items.some((item) => item instanceof ToolResultMessage)).toBe(
        false,
      );
      expect(thread.getLastMessage()).toBeInstanceOf(AssistantMessage);
      expect(thread.getLastMessage()?.content).toEqual([
        expect.objectContaining({
          id: 'read-1',
          name: ToolType.OUTLOOK_READ_EMAIL,
        }),
      ]);
    });

    it('resumes with the posted result, which the next model turn receives verbatim', async () => {
      const { useCase, provider, findThread, createSeedToolResult } =
        buildClientResultHarness(
          [new OutlookReadEmailTool()],
          [
            toolCallTurn({
              id: 'read-1',
              name: ToolType.OUTLOOK_READ_EMAIL,
              input: {},
            }),
            textTurn('Die Bürgerin bittet um eine Fristverlängerung.'),
          ],
        );
      await threadOf(findThread);
      await drain(await useCase.execute(userCommand()));

      await drain(await useCase.execute(postedResult('read-1')));

      expect(createSeedToolResult).toHaveBeenCalledWith(
        expect.objectContaining({
          content: [
            expect.objectContaining({ toolId: 'read-1', result: mailJson }),
          ],
        }),
      );
      expect(provider.requests).toHaveLength(2);
      expect(provider.requests[1].messages.at(-1)).toEqual({
        role: 'tool_result',
        content: [
          expect.objectContaining({
            type: 'tool_result',
            toolCallId: 'read-1',
            result: mailJson,
          }),
        ],
      });
    });

    it('rejects a result for an unknown call or one already answered, persisting nothing', async () => {
      const { useCase, findThread, createSeedToolResult } =
        buildClientResultHarness(
          [new OutlookReadEmailTool()],
          [
            toolCallTurn({
              id: 'read-1',
              name: ToolType.OUTLOOK_READ_EMAIL,
              input: {},
            }),
            textTurn('Die Bürgerin bittet um eine Fristverlängerung.'),
          ],
        );
      await threadOf(findThread);
      await drain(await useCase.execute(userCommand()));

      await expect(
        drain(await useCase.execute(postedResult('read-unknown'))),
      ).rejects.toMatchObject({ code: 'RUN_INVALID_INPUT' });
      expect(createSeedToolResult).not.toHaveBeenCalled();

      await drain(await useCase.execute(postedResult('read-1')));
      await expect(
        drain(await useCase.execute(postedResult('read-1'))),
      ).rejects.toMatchObject({ code: 'RUN_INVALID_INPUT' });
      expect(createSeedToolResult).toHaveBeenCalledTimes(1);
    });

    it('pairs the open call before a user message sent instead, and rejects a later posted result', async () => {
      const { useCase, provider, findThread } = buildClientResultHarness(
        [new OutlookReadEmailTool()],
        [
          toolCallTurn({
            id: 'read-1',
            name: ToolType.OUTLOOK_READ_EMAIL,
            input: {},
          }),
          textTurn('Worum geht es in der E-Mail?'),
        ],
      );
      await threadOf(findThread);
      await drain(await useCase.execute(userCommand()));

      await drain(
        await useCase.execute(
          userCommand(new RunUserInput('Lass gut sein, ich frage anders.')),
        ),
      );

      expect(provider.requests[1].messages.slice(-3)).toEqual([
        expect.objectContaining({ role: 'assistant' }),
        {
          role: 'tool_result',
          content: [
            expect.objectContaining({
              toolCallId: 'read-1',
              result: UNANSWERED_TOOL_CALL_RESULT,
            }),
          ],
        },
        expect.objectContaining({ role: 'user' }),
      ]);
      await expect(
        drain(await useCase.execute(postedResult('read-1'))),
      ).rejects.toMatchObject({ code: 'RUN_INVALID_INPUT' });
    });

    it('keeps a sibling backend result and resumes the open call without running the sibling again', async () => {
      const executeTool = jest.fn().mockResolvedValue('Frist: 14 Tage');
      const search = new InternetSearchTool();
      const { useCase, provider, findThread, createToolResult } =
        buildClientResultHarness(
          [new OutlookReadEmailTool(), search],
          [
            [
              {
                toolCallDeltas: [
                  {
                    index: 0,
                    id: 'read-1',
                    name: ToolType.OUTLOOK_READ_EMAIL,
                    argumentsDelta: '{}',
                  },
                  {
                    index: 1,
                    id: 'search-1',
                    name: search.name,
                    argumentsDelta: '{"query":"Widerspruchsfrist"}',
                  },
                ],
              },
              { finishReason: 'tool_calls' },
            ],
            textTurn('Die Frist beträgt 14 Tage.'),
          ],
          executeTool,
        );
      await threadOf(findThread);
      await drain(await useCase.execute(userCommand()));

      expect(createToolResult).toHaveBeenCalledWith(
        expect.objectContaining({
          content: [expect.objectContaining({ toolId: 'search-1' })],
        }),
      );

      await drain(await useCase.execute(postedResult('read-1')));

      expect(executeTool).toHaveBeenCalledTimes(1);
      expect(provider.requests[1].messages.at(-1)).toEqual({
        role: 'tool_result',
        content: [
          expect.objectContaining({ toolCallId: 'read-1', result: mailJson }),
          expect.objectContaining({
            toolCallId: 'search-1',
            result: 'Frist: 14 Tage',
          }),
        ],
      });
    });

    it('stores the placeholder the model saw when an invalid sibling keeps the run going', async () => {
      const { useCase, provider, findThread, createToolResult } =
        buildClientResultHarness(
          [new OutlookReadEmailTool(), new OutlookReadAttachmentTool()],
          [
            [
              {
                toolCallDeltas: [
                  {
                    index: 0,
                    id: 'read-1',
                    name: ToolType.OUTLOOK_READ_EMAIL,
                    argumentsDelta: '{}',
                  },
                  {
                    index: 1,
                    id: 'attachment-1',
                    name: ToolType.OUTLOOK_READ_ATTACHMENT,
                    argumentsDelta: '{}',
                  },
                ],
              },
              { finishReason: 'tool_calls' },
            ],
            textTurn('Welchen Anhang soll ich lesen?'),
          ],
        );
      const thread = await threadOf(findThread);

      const items = await drain(await useCase.execute(userCommand()));

      expect(provider.requests).toHaveLength(2);
      expect(createToolResult).toHaveBeenCalledWith(
        expect.objectContaining({
          content: [
            expect.objectContaining({
              toolId: 'read-1',
              result: 'Tool execution is handled externally',
            }),
            expect.objectContaining({ toolId: 'attachment-1' }),
          ],
        }),
      );
      const streamed = items.filter(
        (item): item is ToolResultMessage => item instanceof ToolResultMessage,
      );
      expect(streamed.flatMap((message) => message.content)).toHaveLength(2);
      expect(findOpenToolCalls(thread)).toEqual([]);
    });

    it('ends a write call such as outlook__draft_email with the stored placeholder, like send_email', async () => {
      const { useCase, provider, createToolResult } = buildClientResultHarness(
        [new OutlookDraftEmailTool()],
        [
          toolCallTurn({
            id: 'draft-1',
            name: ToolType.OUTLOOK_DRAFT_EMAIL,
            input: { body: 'Sehr geehrte Frau Muster, ...' },
          }),
        ],
      );

      const items = await drain(await useCase.execute(userCommand()));

      expect(provider.requests).toHaveLength(1);
      expect(createToolResult).toHaveBeenCalledWith(
        expect.objectContaining({
          content: [
            expect.objectContaining({
              toolId: 'draft-1',
              result: 'Tool execution is handled externally',
            }),
          ],
        }),
      );
      expect(items.at(-1)).toBeInstanceOf(ToolResultMessage);
    });
  });
});
