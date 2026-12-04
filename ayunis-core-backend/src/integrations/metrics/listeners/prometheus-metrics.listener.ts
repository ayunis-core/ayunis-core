import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import { Counter, Histogram } from 'prom-client';
import { UserCreatedEvent } from 'src/iam/users/application/events/user-created.event';
import { UserMessageCreatedEvent } from 'src/domain/messages/application/events/user-message-created.event';
import { AssistantMessageCreatedEvent } from 'src/domain/messages/application/events/assistant-message-created.event';
import { RunExecutedEvent } from 'src/domain/runs/application/events/run-executed.event';
import { RunTerminalEvent } from 'src/domain/runs/application/events/run-terminal.event';
import { InferenceCompletedEvent } from 'src/domain/runs/application/events/inference-completed.event';
import { ConsumptionRecordedEvent } from 'src/domain/usage/application/events/consumption-recorded.event';
import { TokenConsumption } from 'src/domain/usage/domain/consumptions/token-consumption';
import {
  ApiKeyAttribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { ToolUsedEvent } from 'src/domain/runs/application/events/tool-used.event';
import { RunToolCompletedEvent } from 'src/domain/runs/application/events/run-tool-completed.event';
import { RunUsageCollectionEvent } from 'src/domain/usage/application/events/run-usage-collection.event';
import { ThreadMessageAddedEvent } from 'src/domain/threads/application/events/thread-message-added.event';
import { MarketplaceSkillInstalledEvent } from 'src/domain/skills/application/events/marketplace-skill-installed.event';
import { MarketplaceIntegrationInstalledEvent } from 'src/domain/mcp/application/events/marketplace-integration-installed.event';
import { MarketplaceRoutineInstalledEvent } from 'src/domain/routines/application/events/marketplace-routine-installed.event';
import {
  AYUNIS_USER_CREATIONS_TOTAL,
  AYUNIS_MESSAGES_TOTAL,
  AYUNIS_USER_ACTIVITY_TOTAL,
  AYUNIS_RUNS_TOTAL,
  AYUNIS_RUN_DURATION_SECONDS,
  AYUNIS_RUN_TOOL_CALLS_TOTAL,
  AYUNIS_RUN_USAGE_COLLECTIONS_TOTAL,
  AYUNIS_INFERENCE_DURATION_SECONDS,
  AYUNIS_INFERENCE_ERRORS_TOTAL,
  AYUNIS_TOKENS_TOTAL,
  AYUNIS_CONSUMPTION_TOTAL,
  AYUNIS_TOOL_USES_TOTAL,
  AYUNIS_THREAD_MESSAGE_COUNT,
  AYUNIS_MARKETPLACE_INSTALLS_TOTAL,
} from 'src/integrations/metrics/metrics.constants';
import { safeMetric } from 'src/integrations/metrics/metrics.utils';
import { classifyInferenceError } from 'src/integrations/metrics/classify-inference-error.helper';

/**
 * Subscribes to domain events and records the corresponding Prometheus
 * metrics. This consolidates all metric recording that previously lived
 * in individual use cases and services.
 */
@Injectable()
export class PrometheusMetricsListener {
  private readonly logger = new Logger(PrometheusMetricsListener.name);

  constructor(
    @InjectMetric(AYUNIS_USER_CREATIONS_TOTAL)
    private readonly userCreationsCounter: Counter<string>,
    @InjectMetric(AYUNIS_MESSAGES_TOTAL)
    private readonly messagesCounter: Counter<string>,
    @InjectMetric(AYUNIS_USER_ACTIVITY_TOTAL)
    private readonly userActivityCounter: Counter<string>,
    @InjectMetric(AYUNIS_RUNS_TOTAL)
    private readonly runsCounter: Counter<string>,
    @InjectMetric(AYUNIS_RUN_DURATION_SECONDS)
    private readonly runDurationHistogram: Histogram<string>,
    @InjectMetric(AYUNIS_RUN_TOOL_CALLS_TOTAL)
    private readonly runToolCallsCounter: Counter<string>,
    @InjectMetric(AYUNIS_RUN_USAGE_COLLECTIONS_TOTAL)
    private readonly runUsageCollectionsCounter: Counter<string>,
    @InjectMetric(AYUNIS_INFERENCE_DURATION_SECONDS)
    private readonly inferenceHistogram: Histogram<string>,
    @InjectMetric(AYUNIS_INFERENCE_ERRORS_TOTAL)
    private readonly inferenceErrorsCounter: Counter<string>,
    @InjectMetric(AYUNIS_TOKENS_TOTAL)
    private readonly tokensCounter: Counter<string>,
    @InjectMetric(AYUNIS_CONSUMPTION_TOTAL)
    private readonly consumptionCounter: Counter<string>,
    @InjectMetric(AYUNIS_TOOL_USES_TOTAL)
    private readonly toolUsesCounter: Counter<string>,
    @InjectMetric(AYUNIS_THREAD_MESSAGE_COUNT)
    private readonly threadMessageHistogram: Histogram<string>,
    @InjectMetric(AYUNIS_MARKETPLACE_INSTALLS_TOTAL)
    private readonly marketplaceInstallsCounter: Counter<string>,
  ) {}

  @OnEvent(UserCreatedEvent.EVENT_NAME)
  handleUserCreated(event: UserCreatedEvent): void {
    safeMetric(this.logger, () => {
      this.userCreationsCounter.inc({
        org_id: event.orgId,
        department: normalizeDepartment(event.user.department),
      });
    });
  }

  @OnEvent(UserMessageCreatedEvent.EVENT_NAME)
  handleUserMessageCreated(event: UserMessageCreatedEvent): void {
    safeMetric(this.logger, () => {
      this.messagesCounter.inc({
        user_id: event.userId,
        org_id: event.orgId,
        role: 'user',
      });
    });
  }

  @OnEvent(AssistantMessageCreatedEvent.EVENT_NAME)
  handleAssistantMessageCreated(event: AssistantMessageCreatedEvent): void {
    safeMetric(this.logger, () => {
      this.messagesCounter.inc({
        user_id: event.userId,
        org_id: event.orgId,
        role: 'assistant',
      });
    });
  }

  @OnEvent(RunExecutedEvent.EVENT_NAME)
  handleRunExecuted(event: RunExecutedEvent): void {
    safeMetric(this.logger, () => {
      this.userActivityCounter.inc({
        user_id: event.userId,
        org_id: event.orgId,
      });
    });
  }

  @OnEvent(RunTerminalEvent.EVENT_NAME)
  handleRunTerminal(event: RunTerminalEvent): void {
    const labels = {
      execution_path: event.executionPath,
      outcome: event.outcome,
    };
    safeMetric(this.logger, () => this.runsCounter.inc(labels));
    safeMetric(this.logger, () =>
      this.runDurationHistogram.observe(labels, event.durationMs / 1000),
    );
  }

  @OnEvent(RunToolCompletedEvent.EVENT_NAME)
  handleRunToolCompleted(event: RunToolCompletedEvent): void {
    safeMetric(this.logger, () =>
      this.runToolCallsCounter.inc({
        execution_path: event.executionPath,
        outcome: event.outcome,
      }),
    );
  }

  @OnEvent(RunUsageCollectionEvent.EVENT_NAME)
  handleRunUsageCollection(event: RunUsageCollectionEvent): void {
    safeMetric(this.logger, () =>
      this.runUsageCollectionsCounter.inc({
        execution_path: event.executionPath,
        outcome: event.outcome,
      }),
    );
  }

  @OnEvent(InferenceCompletedEvent.EVENT_NAME)
  handleInferenceCompleted(event: InferenceCompletedEvent): void {
    const streamingLabel = event.streaming ? 'true' : 'false';

    safeMetric(this.logger, () => {
      this.inferenceHistogram.observe(
        {
          model: event.model,
          provider: event.provider,
          streaming: streamingLabel,
          execution_path: event.executionPath,
        },
        event.durationMs / 1000,
      );
    });

    if (event.error) {
      safeMetric(this.logger, () => {
        this.inferenceErrorsCounter.inc({
          model: event.model,
          provider: event.provider,
          error_type: classifyInferenceError({
            message: event.error!.message,
            status: event.error!.statusCode,
          }),
          streaming: streamingLabel,
          execution_path: event.executionPath,
        });
      });
    }
  }

  @OnEvent(ConsumptionRecordedEvent.EVENT_NAME)
  handleConsumptionRecorded({ usage }: ConsumptionRecordedEvent): void {
    const { attribution, consumption } = usage;
    // Label the principals an entry is not attributed to as 'none' rather
    // than collapsing API-key and organization usage into an 'unknown' user.
    const baseLabels = {
      user_id:
        (attribution instanceof UserAttribution && attribution.userId) ||
        'none',
      api_key_id:
        (attribution instanceof ApiKeyAttribution && attribution.apiKeyId) ||
        'none',
      org_id: usage.organizationId,
      model: consumption.providerModel.modelName,
      provider: consumption.providerModel.provider,
    };

    safeMetric(this.logger, () => {
      this.consumptionCounter.inc(
        {
          ...baseLabels,
          category: usage.category,
          kind: consumption.kind,
          unit: consumption.unit,
        },
        consumption.quantity,
      );
    });

    if (consumption instanceof TokenConsumption) {
      this.recordTokens(baseLabels, consumption);
    }
  }

  private recordTokens(
    baseLabels: Record<string, string>,
    consumption: TokenConsumption,
  ): void {
    if (consumption.inputTokens > 0) {
      safeMetric(this.logger, () => {
        this.tokensCounter.inc(
          { ...baseLabels, direction: 'input' },
          consumption.inputTokens,
        );
      });
    }

    if (consumption.outputTokens > 0) {
      safeMetric(this.logger, () => {
        this.tokensCounter.inc(
          { ...baseLabels, direction: 'output' },
          consumption.outputTokens,
        );
      });
    }
  }

  @OnEvent(ToolUsedEvent.EVENT_NAME)
  handleToolUsed(event: ToolUsedEvent): void {
    safeMetric(this.logger, () => {
      this.toolUsesCounter.inc({
        user_id: event.userId,
        org_id: event.orgId,
        tool_name: event.toolName,
      });
    });
  }

  @OnEvent(ThreadMessageAddedEvent.EVENT_NAME)
  handleThreadMessageAdded(event: ThreadMessageAddedEvent): void {
    safeMetric(this.logger, () => {
      this.threadMessageHistogram.observe(
        { user_id: event.userId, org_id: event.orgId },
        event.messageCount,
      );
    });
  }

  @OnEvent(MarketplaceSkillInstalledEvent.EVENT_NAME)
  handleMarketplaceSkillInstalled(event: MarketplaceSkillInstalledEvent): void {
    safeMetric(this.logger, () => {
      this.marketplaceInstallsCounter.inc({
        user_id: event.userId,
        org_id: event.orgId,
        marketplace_type: 'skill',
        marketplace_slug: event.identifier,
      });
    });
  }

  @OnEvent(MarketplaceIntegrationInstalledEvent.EVENT_NAME)
  handleMarketplaceIntegrationInstalled(
    event: MarketplaceIntegrationInstalledEvent,
  ): void {
    safeMetric(this.logger, () => {
      this.marketplaceInstallsCounter.inc({
        user_id: event.userId,
        org_id: event.orgId,
        marketplace_type: 'integration',
        marketplace_slug: event.identifier,
      });
    });
  }

  @OnEvent(MarketplaceRoutineInstalledEvent.EVENT_NAME)
  handleMarketplaceRoutineInstalled(
    event: MarketplaceRoutineInstalledEvent,
  ): void {
    safeMetric(this.logger, () => {
      this.marketplaceInstallsCounter.inc({
        user_id: event.userId,
        org_id: event.orgId,
        marketplace_type: 'routine',
        marketplace_slug: event.identifier,
      });
    });
  }
}

/**
 * Normalizes the department label for Prometheus. The "other:" prefix
 * is stripped to a plain "other" to keep cardinality low.
 */
function normalizeDepartment(department?: string): string {
  if (!department) return 'none';
  return department.startsWith('other:') ? 'other' : department;
}
