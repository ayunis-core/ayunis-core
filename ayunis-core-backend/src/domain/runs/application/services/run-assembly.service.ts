import type { UUID } from 'crypto';
import {
  run,
  RunContext,
  type Hook,
  type Message,
  type ModelProvider,
} from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import { UnmaskedTermsService } from 'src/domain/runs/application/services/unmasked-terms.service';
import { ResolveModelProviderQuery } from 'src/domain/models/application/use-cases/resolve-model-provider/resolve-model-provider.query';
import { ResolveModelProviderUseCase } from 'src/domain/models/application/use-cases/resolve-model-provider/resolve-model-provider.use-case';
import { ContextBudgetHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-budget-hook.factory';
import { ContextCompactionHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-compaction-hook.factory';
import { CreditGateHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/credit-gate-hook.factory';
import { ContextSizeHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-size-hook.factory';
import { ModelCallObservabilityHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/model-call-observability-hook.factory';
import { PersistenceHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/persistence-hook.factory';
import { ToolUsageHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/tool-usage-hook.factory';
import { UsageHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/usage-hook.factory';
import { RuntimeHistoryMaterializer } from 'src/domain/runs/application/services/agent-runtime/runtime-history-materializer.service';
import { compactedHistory } from 'src/domain/runs/application/util/agent-runtime/compacted-history.util';
import { attachToolResultImages } from 'src/domain/runs/application/util/agent-runtime/attach-tool-result-images.util';
import { RuntimeModelRegistry } from 'src/domain/runs/application/services/agent-runtime/runtime-model.registry';
import { RUN_RETRY_CONFIG } from 'src/domain/runs/application/util/agent-runtime/run-retry-config.util';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { PreparedRun } from 'src/domain/runs/application/models/run-assembly.model';

export interface AssembledRun {
  events: ReturnType<typeof run>;
  models: RuntimeModelRegistry;
}

@Injectable()
export class RunAssemblyService {
  constructor(
    private readonly unmaskedTermsService: UnmaskedTermsService,
    private readonly resolveModelProviderUseCase: ResolveModelProviderUseCase,
    private readonly runtimeHistoryMaterializer: RuntimeHistoryMaterializer,
    private readonly creditGateHookFactory: CreditGateHookFactory,
    private readonly usageHookFactory: UsageHookFactory,
    private readonly contextSizeHookFactory: ContextSizeHookFactory,
    private readonly modelCallObservabilityHookFactory: ModelCallObservabilityHookFactory,
    private readonly persistenceHookFactory: PersistenceHookFactory,
    private readonly toolUsageHookFactory: ToolUsageHookFactory,
    private readonly contextCompactionHookFactory: ContextCompactionHookFactory,
    private readonly contextBudgetHookFactory: ContextBudgetHookFactory,
  ) {}

  async assemble(
    prepared: PreparedRun,
    onMessagePersisted: (messageId: UUID) => void,
    signal?: AbortSignal,
  ): Promise<AssembledRun> {
    const provider = await this.resolveModelProviderUseCase.execute(
      new ResolveModelProviderQuery(prepared.model),
    );
    const messages = await this.materializeHistory(prepared, provider);
    const context = RunContext.create({
      orgId: prepared.orgId,
      userId: prepared.userId,
      threadId: prepared.thread.id,
      isAnonymous: prepared.isAnonymous,
    });
    const models = RuntimeModelRegistry.attach(context);
    models.register(provider, prepared.model);
    return {
      events: run({
        instructions: prepared.instructions,
        model: provider,
        messages,
        tools: prepared.tools,
        ...(prepared.tools.length > 0 ? { toolChoice: 'auto' as const } : {}),
        hooks: this.buildHooks(prepared, models, onMessagePersisted, signal),
        context,
        maxIterations: prepared.maxIterations,
        retry: RUN_RETRY_CONFIG,
        ...(signal ? { signal } : {}),
      }),
      models,
    };
  }

  private async materializeHistory(
    prepared: PreparedRun,
    provider: ModelProvider,
  ): Promise<Message[]> {
    const historyMessages = await this.unmaskedTermsService.revealUnmaskedTerms(
      compactedHistory(prepared.thread),
      prepared.thread.id,
      prepared.isAnonymous,
    );
    const history = await this.runtimeHistoryMaterializer.materialize({
      messages: historyMessages,
      orgId: prepared.orgId,
      backendTools: prepared.backendTools,
      request: {
        instructions: prepared.instructions,
        tools: prepared.tools,
        model: prepared.model,
        tokenEstimator: provider.tokenEstimator,
      },
    });
    return attachToolResultImages(history, prepared.toolResultImages);
  }

  private buildHooks(
    prepared: PreparedRun,
    models: RuntimeModelRegistry,
    onMessagePersisted: (messageId: UUID) => void,
    signal?: AbortSignal,
  ): Hook[] {
    const billing = {
      organizationId: prepared.orgId,
      attribution: Attribution.user(prepared.userId),
      category: UsageCategory.CHAT,
    };
    // Core hooks cannot be removed by a profile. Usage must persist before retry
    // evaluation; profile hooks (e.g. the skill refresh) run before compaction
    // and budgeting, then observe the final request after every
    // request-mutating hook.
    return [
      this.creditGateHookFactory.create({
        billing,
        resolveModel: models.resolve,
      }),
      this.usageHookFactory.create({
        billing,
        resolveModel: models.resolve,
        mode: prepared.thread.mode,
      }),
      this.contextSizeHookFactory.create({ threadId: prepared.thread.id }),
      this.persistenceHookFactory.create({
        onMessagePersisted,
        thread: prepared.thread,
        integrations: prepared.toolIntegrations,
        awaitingClientResultToolNames: prepared.awaitingClientResultToolNames,
      }),
      this.toolUsageHookFactory.create({
        userId: prepared.userId,
        orgId: prepared.orgId,
        integrations: prepared.toolIntegrations,
      }),
      ...prepared.profileHooks,
      this.contextCompactionHookFactory.create({
        thread: prepared.thread,
        contextTokens: prepared.thread.contextTokens,
        model: prepared.model,
        principal: { userId: prepared.userId, orgId: prepared.orgId },
        signal,
      }),
      this.contextBudgetHookFactory.create({ model: prepared.model }),
      this.modelCallObservabilityHookFactory.create({
        userId: prepared.userId,
        orgId: prepared.orgId,
        models,
        toolIntegrations: prepared.toolIntegrations,
      }),
    ];
  }
}
