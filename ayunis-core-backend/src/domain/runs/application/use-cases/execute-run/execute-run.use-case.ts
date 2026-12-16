import { integrationWarningItems } from 'src/domain/runs/domain/run-integration-warning';
import type { UUID } from 'crypto';
import type {
  PreparedRun,
  PreparedTools,
} from 'src/domain/runs/application/models/run-assembly.model';
import { Injectable, Logger } from '@nestjs/common';
import { AnonymizationInputTooLongError } from 'src/common/anonymization/application/anonymization.errors';
import { ProviderUnavailableError } from 'src/common/errors/provider.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import type { Tool as BackendTool } from 'src/domain/tools/domain/tool.entity';
import { ActivateSkillOnThreadUseCase } from 'src/domain/skills/application/use-cases/activate-skill-on-thread/activate-skill-on-thread.use-case';
import { ActivateSkillOnThreadCommand } from 'src/domain/skills/application/use-cases/activate-skill-on-thread/activate-skill-on-thread.command';
import { AnonymizeTextForThreadUseCase } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.use-case';
import { AnonymizeTextForThreadCommand } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.command';
import type { ThreadPiiMask } from 'src/domain/thread-pii-masks/domain/thread-pii-mask.entity';
import { ThreadPiiMaskThreadMissingError } from 'src/domain/thread-pii-masks/application/thread-pii-masks.errors';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import { AddMessageToThreadUseCase } from 'src/domain/threads/application/use-cases/add-message-to-thread/add-message-to-thread.use-case';
import { AddMessageCommand } from 'src/domain/threads/application/use-cases/add-message-to-thread/add-message.command';
import { CreateUserMessageUseCase } from 'src/domain/messages/application/use-cases/create-user-message/create-user-message.use-case';
import { CreateUserMessageCommand } from 'src/domain/messages/application/use-cases/create-user-message/create-user-message.command';
import { CreateToolResultMessageUseCase } from 'src/domain/messages/application/use-cases/create-tool-result-message/create-tool-result-message.use-case';
import { CreateToolResultMessageCommand } from 'src/domain/messages/application/use-cases/create-tool-result-message/create-tool-result-message.command';
import {
  RunNudgeInput,
  RunRegenerateInput,
  RunUserInput,
  RunToolContinuationInput,
  RunToolDecisionsInput,
  RunToolResultInput,
  type RunInput,
} from 'src/domain/runs/domain/run-input.entity';
import {
  RunPiiMasksUpdate,
  type RunStreamItem,
} from 'src/domain/runs/domain/run-pii-masks-update.entity';
import {
  RunAnonymizationUnavailableError,
  RunInvalidInputError,
  UnexpectedRunError,
} from 'src/domain/runs/application/runs.errors';
import { MessageCleanupService } from 'src/domain/runs/application/services/message-cleanup.service';
import { ThreadCompactionRecorder } from 'src/domain/runs/application/services/thread-compaction-recorder.service';
import { ThreadRunLock } from 'src/domain/runs/application/services/thread-run-lock.service';
import { RunTelemetryService } from 'src/domain/runs/application/services/run-telemetry.service';
import { ToolResultCollectorService } from 'src/domain/runs/application/services/tool-result-collector.service';
import {
  ToolCallConfirmationService,
  answerWithoutRunning,
} from 'src/domain/runs/application/services/tool-call-confirmation.service';
import type { ToolResultMessageContent } from 'src/domain/messages/domain/message-contents/tool-result.message-content.entity';
import type { ToolResultMessage } from 'src/domain/messages/domain/messages/tool-result-message.entity';
import { RunModelAdmissionService } from 'src/domain/runs/application/services/run-model-admission.service';
import { AnswerRegenerationService } from 'src/domain/runs/application/services/answer-regeneration.service';
import { BackendToolAdapter } from 'src/domain/runs/application/services/agent-runtime/backend-tool.adapter';
import { adaptRunEventsToStream } from 'src/domain/runs/application/services/agent-runtime/run-event-stream.adapter';
import { RuntimeToolIntegrationRegistry } from 'src/domain/runs/application/services/agent-runtime/runtime-tool-integration.registry';
import type { RunExecutionOutcome } from 'src/domain/runs/application/models/run-execution-outcome.model';
import type { ExecuteRunCommand } from 'src/domain/runs/application/use-cases/execute-run/execute-run.command';
import type {
  OwnMessage,
  SeededInput,
} from 'src/domain/runs/application/models/execute-run.model';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { shouldPreserveTranscript } from 'src/domain/runs/application/util/rejected-transcript-policy.util';
import { toRunError } from 'src/domain/runs/application/util/to-run-error.util';
import { openThreadRun } from 'src/domain/runs/application/util/open-thread-run.util';
import { prepareToolResultInput } from 'src/domain/runs/application/util/prepare-tool-result-input.util';
import { RunAssemblyService } from 'src/domain/runs/application/services/run-assembly.service';
import { RunProfileRegistry } from 'src/domain/runs/application/services/run-profiles/run-profile.registry';
import { RunProfileAssembler } from 'src/domain/runs/application/services/run-profiles/run-profile-assembler.service';

@Injectable()
export class ExecuteRunUseCase {
  private readonly runEventStreamLogger = new Logger('RunEventStreamAdapter');
  private readonly logger = new Logger(ExecuteRunUseCase.name);

  constructor(
    private readonly contextService: ContextService,
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly runModelAdmission: RunModelAdmissionService,
    private readonly backendToolAdapter: BackendToolAdapter,
    private readonly activateSkillOnThreadUseCase: ActivateSkillOnThreadUseCase,
    private readonly anonymizeTextForThreadUseCase: AnonymizeTextForThreadUseCase,
    private readonly createUserMessageUseCase: CreateUserMessageUseCase,
    private readonly createToolResultMessageUseCase: CreateToolResultMessageUseCase,
    private readonly addMessageToThreadUseCase: AddMessageToThreadUseCase,
    private readonly messageCleanupService: MessageCleanupService,
    private readonly runTelemetryService: RunTelemetryService,
    private readonly toolResultCollectorService: ToolResultCollectorService,
    private readonly runAssemblyService: RunAssemblyService,
    private readonly runProfileRegistry: RunProfileRegistry,
    private readonly runProfileAssembler: RunProfileAssembler,
    private readonly threadRunLock: ThreadRunLock,
    private readonly toolCallConfirmationService: ToolCallConfirmationService,
    private readonly threadCompactionRecorder: ThreadCompactionRecorder,
    private readonly answerRegeneration: AnswerRegenerationService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRunError)
  async execute(
    command: ExecuteRunCommand,
  ): Promise<AsyncGenerator<RunStreamItem, RunExecutionOutcome | void, void>> {
    this.logger.log({ threadId: command.threadId }, 'executeRun');
    return this.runTelemetryService.track('agent_runtime', () =>
      this.createRunStream(command),
    );
  }

  // Telemetry must observe the classified error, not the raw dependency failure.
  @HandleUnexpectedErrors(UnexpectedRunError)
  private async createRunStream(
    command: ExecuteRunCommand,
  ): Promise<AsyncGenerator<RunStreamItem, RunExecutionOutcome, void>> {
    // Read history under the lock to avoid a partially persisted prior turn.
    return openThreadRun(this.threadRunLock, command, async () => {
      const prepared = await this.prepareRun(command);
      command.onModelAdmitted?.(prepared.model);
      return this.streamRun(prepared, command.input, command.signal);
    });
  }

  private async prepareRun(command: ExecuteRunCommand): Promise<PreparedRun> {
    const { userId, orgId } = getRequiredUserContext(this.contextService);
    this.runTelemetryService.recordAttempt(userId, orgId);

    const thread = await this.findThreadFor(command);
    const admitted = await this.runModelAdmission.admit(
      thread,
      command.profile,
      command.input,
      { userId, orgId },
    );
    const activated = await this.activateSkillIfRequested(command, thread);
    // Saved before assembly, so the continuing run already allows the tool.
    if (command.input instanceof RunToolDecisionsInput) {
      await this.toolCallConfirmationService.saveAlwaysAllowedTools(
        activated.thread,
        command.input,
      );
    }
    const profile = this.runProfileRegistry.get(command.profile.id);
    const assembled = await this.runProfileAssembler.assemble(profile, {
      ...admitted,
      profile: command.profile,
      thread: activated.thread,
      userId,
      orgId,
      activatedSkillName: activated.skillName,
    });
    const preparedTools = this.prepareTools(
      assembled.tools,
      assembled.toolsNeedingApproval,
    );

    return {
      thread: activated.thread,
      model: admitted.model,
      orgId,
      userId,
      isAnonymous: admitted.isAnonymous,
      instructions: assembled.instructions,
      integrationWarnings: assembled.warnings,
      fairUseNotice: admitted.fairUseNotice,
      maxIterations: profile.maxIterations,
      ...preparedTools,
      profileHooks: assembled.createHooks(preparedTools.toolIntegrations),
      skillInstructions: activated.skillInstructions,
    };
  }

  private async findThreadFor(command: ExecuteRunCommand): Promise<Thread> {
    const { thread } = await this.findThreadUseCase.execute(
      new FindThreadQuery(command.threadId),
    );
    this.validateInput(thread, command.input);
    return thread;
  }

  private validateInput(thread: Thread, input: RunInput): void {
    this.toolCallConfirmationService.validateInput(thread, input);
    if (input instanceof RunRegenerateInput) {
      this.answerRegeneration.validate(thread);
    }
  }

  private prepareTools(
    backendTools: BackendTool[],
    toolsNeedingApproval: ReadonlySet<string>,
  ): PreparedTools {
    const tools = this.backendToolAdapter.toRuntimeTools(
      backendTools,
      toolsNeedingApproval,
    );
    const toolIntegrations = new RuntimeToolIntegrationRegistry(
      backendTools,
      tools,
    );
    return {
      tools,
      backendTools,
      toolIntegrations,
      awaitingClientResultToolNames:
        toolIntegrations.awaitingClientResultToolNames,
    };
  }

  private async activateSkillIfRequested(
    command: ExecuteRunCommand,
    thread: Thread,
  ): Promise<{
    thread: Thread;
    skillInstructions?: string;
    skillName?: string;
  }> {
    const input = command.input;
    if (!(input instanceof RunUserInput) || !input.skillId) {
      return { thread };
    }
    const activation = await this.activateSkillOnThreadUseCase.execute(
      new ActivateSkillOnThreadCommand(input.skillId, thread),
    );
    const refreshed = await this.findThreadUseCase.execute(
      new FindThreadQuery(command.threadId),
    );
    return {
      thread: refreshed.thread,
      skillInstructions: activation.instructions,
      skillName: activation.skillName,
    };
  }

  private async *streamRun(
    prepared: PreparedRun,
    input: RunInput,
    signal?: AbortSignal,
  ): AsyncGenerator<RunStreamItem, RunExecutionOutcome, void> {
    let cleanupRequired = true;
    const ownedMessageIds = new Set<UUID>();
    const own: OwnMessage = (messageId) => ownedMessageIds.add(messageId);
    if (signal?.aborted) {
      if (input instanceof RunUserInput) input.releaseImages();
      return 'aborted';
    }
    try {
      const seeded = await this.seedInput(prepared, input, own);
      if (seeded === null) {
        cleanupRequired = false;
        return 'aborted';
      }
      // Removing a settled continuation would make its earlier calls replayable.
      cleanupRequired = !(input instanceof RunToolContinuationInput);
      // Masks first, so the client can resolve {{pii:…}} tokens in the message.
      if (seeded.masks) {
        yield new RunPiiMasksUpdate(seeded.masks);
      }
      yield* seeded.messages;
      yield* runNotices(prepared, seeded);
      const outcome = yield* this.streamRuntime(prepared, own, signal);
      cleanupRequired = cleanupRequired && outcome === 'aborted';
      return outcome;
    } catch (error) {
      if (shouldPreserveTranscript(error, input)) cleanupRequired = false;
      throw toRunError(error, this.logger);
    } finally {
      if (cleanupRequired) {
        await this.messageCleanupService.cleanupTrailingNonAssistantMessages(
          prepared.thread.id,
          ownedMessageIds,
        );
      }
    }
  }

  private async *streamRuntime(
    prepared: PreparedRun,
    own: OwnMessage,
    signal?: AbortSignal,
  ): AsyncGenerator<RunStreamItem, RunExecutionOutcome, void> {
    const started = await this.runAssemblyService.assemble(
      prepared,
      own,
      signal,
    );
    return yield* adaptRunEventsToStream(
      started.events,
      prepared.thread.id,
      this.runEventStreamLogger,
      {
        integrations: prepared.toolIntegrations,
        models: started.models,
        awaitingClientResultToolNames: prepared.awaitingClientResultToolNames,
        persistCompaction: (compaction) =>
          this.threadCompactionRecorder.record(prepared.thread.id, compaction),
      },
    );
  }

  private async seedInput(
    prepared: PreparedRun,
    input: RunInput,
    own: OwnMessage,
  ): Promise<SeededInput | null> {
    try {
      return await this.persistInput(prepared, input, own);
    } catch (error) {
      if (error instanceof ThreadPiiMaskThreadMissingError) return null;
      throw error;
    } finally {
      if (input instanceof RunUserInput) input.releaseImages();
    }
  }

  private async persistInput(
    prepared: PreparedRun,
    input: RunInput,
    own: OwnMessage,
  ): Promise<SeededInput | null> {
    if (input instanceof RunUserInput) {
      return this.persistUserMessage(prepared, input, own);
    }
    if (input instanceof RunRegenerateInput) {
      await this.answerRegeneration.removeLastAnswer(prepared);
      return { messages: [], masks: null };
    }
    if (
      input instanceof RunToolResultInput ||
      input instanceof RunToolDecisionsInput
    ) {
      return this.persistToolResultSeed(prepared, input, own);
    }
    throw new RunInvalidInputError('Invalid run input');
  }

  private async persistUserMessage(
    prepared: PreparedRun,
    input: RunUserInput,
    own: OwnMessage,
  ): Promise<SeededInput | null> {
    const hasText = this.validateUserInput(prepared, input);
    let text = input.text;
    let masks: ThreadPiiMask[] | null = null;
    if (hasText && prepared.isAnonymous) {
      const anonymized = await this.anonymizeUserText(prepared, input.text);
      text = anonymized.anonymizedText;
      masks = anonymized.masks;
    }
    // Settle rejected calls before appending the next user message.
    const rejections = await this.rejectCallsAwaitingConfirmation(
      prepared,
      own,
    );
    if (rejections === null) return null;
    const message = await this.createUserMessageUseCase.execute(
      new CreateUserMessageCommand(
        prepared.thread.id,
        text,
        input.pendingImages,
        prepared.skillInstructions,
        input instanceof RunNudgeInput,
      ),
    );
    own(message.id);
    this.addMessageToThreadUseCase.execute(
      new AddMessageCommand(prepared.thread, message),
    );
    return {
      messages: [...rejections, message],
      masks,
    };
  }

  private validateUserInput(
    prepared: PreparedRun,
    input: RunUserInput,
  ): boolean {
    const hasText = !!input.text && input.text.trim().length > 0;
    const hasImages = input.pendingImages.length > 0;
    const hasSkillInstructions = !!prepared.skillInstructions?.trim();
    if (!hasText && !hasImages && !hasSkillInstructions) {
      throw new RunInvalidInputError(
        'Message must contain non-empty text, at least one image, or skill instructions',
      );
    }
    if (hasImages && !prepared.model.canVision) {
      throw new RunInvalidInputError(
        'The selected model does not support image inputs',
      );
    }
    return hasText;
  }

  private async rejectCallsAwaitingConfirmation(
    prepared: PreparedRun,
    own: OwnMessage,
  ): Promise<ToolResultMessage[] | null> {
    const contents = answerWithoutRunning(prepared.thread);
    if (contents.length === 0) return [];
    const message = await this.persistToolResults(prepared, contents, own);
    return message && [message];
  }

  private async anonymizeUserText(
    prepared: PreparedRun,
    text: string,
  ): Promise<{ anonymizedText: string; masks: ThreadPiiMask[] }> {
    try {
      const result = await this.anonymizeTextForThreadUseCase.execute(
        new AnonymizeTextForThreadCommand(
          text,
          prepared.orgId,
          prepared.thread.id,
        ),
      );
      return { anonymizedText: result.anonymizedText, masks: result.masks };
    } catch (error) {
      if (
        error instanceof AnonymizationInputTooLongError ||
        error instanceof ProviderUnavailableError ||
        error instanceof ThreadPiiMaskThreadMissingError
      ) {
        throw error;
      }
      throw new RunAnonymizationUnavailableError(
        {
          originalError:
            error instanceof Error ? error.message : 'Unknown error',
        },
        error,
      );
    }
  }

  private async persistToolResultSeed(
    prepared: PreparedRun,
    input: RunToolResultInput | RunToolDecisionsInput,
    own: OwnMessage,
  ): Promise<SeededInput | null> {
    const safeInput =
      input instanceof RunToolResultInput
        ? await prepareToolResultInput(
            prepared.thread,
            prepared.isAnonymous,
            input,
            (text) => this.anonymizeUserText(prepared, text),
          )
        : { input, masks: null };
    const { contents, piiMasks, integrationWarnings } =
      await this.toolResultCollectorService.collectToolResults({
        thread: prepared.thread,
        tools: prepared.backendTools,
        input: safeInput.input,
        orgId: prepared.orgId,
        isAnonymous: prepared.isAnonymous,
        executionPath: 'agent_runtime',
      });
    if (contents.length === 0) {
      throw new RunInvalidInputError(
        'No pending tool call to attach this result to',
      );
    }
    const message = await this.persistToolResults(prepared, contents, own);
    if (message === null) return null;
    return {
      messages: [message],
      masks: piiMasks ?? safeInput.masks,
      integrationWarnings,
    };
  }

  private async persistToolResults(
    prepared: PreparedRun,
    contents: ToolResultMessageContent[],
    own: OwnMessage,
  ): Promise<ToolResultMessage | null> {
    const message = await this.createToolResultMessageUseCase.execute(
      new CreateToolResultMessageCommand(prepared.thread.id, contents),
    );
    if (message === null) return null;
    own(message.id);
    this.addMessageToThreadUseCase.execute(
      new AddMessageCommand(prepared.thread, message),
    );
    return message;
  }
}

function* runNotices(
  prepared: PreparedRun,
  seeded: SeededInput,
): Generator<RunStreamItem> {
  if (prepared.fairUseNotice) yield prepared.fairUseNotice;
  yield* integrationWarningItems(prepared.integrationWarnings);
  yield* integrationWarningItems(seeded.integrationWarnings);
}
