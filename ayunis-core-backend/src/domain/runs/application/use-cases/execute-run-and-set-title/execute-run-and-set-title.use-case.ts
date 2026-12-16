import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ExecuteRunAndSetTitleCommand } from './execute-run-and-set-title.command';
import { ExecuteRunUseCase } from 'src/domain/runs/application/use-cases/execute-run/execute-run.use-case';
import { ExecuteRunCommand } from 'src/domain/runs/application/use-cases/execute-run/execute-run.command';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import { GenerateAndSetThreadTitleUseCase } from 'src/domain/threads/application/use-cases/generate-and-set-thread-title/generate-and-set-thread-title.use-case';
import { GenerateAndSetThreadTitleCommand } from 'src/domain/threads/application/use-cases/generate-and-set-thread-title/generate-and-set-thread-title.command';
import {
  RunEvent,
  RunThreadEvent,
} from 'src/domain/runs/application/models/run-events.model';
import type { RunStreamItem } from 'src/domain/runs/domain/run-pii-masks-update.entity';
import {
  runErrorEvent,
  runSessionEvent,
  runStreamItemEvent,
} from 'src/domain/runs/application/util/run-event.util';
import {
  RunInput,
  RunUserInput,
} from 'src/domain/runs/domain/run-input.entity';
import { RunNoModelFoundError } from 'src/domain/runs/application/runs.errors';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { AnonymizeTextForOrgUseCase } from 'src/domain/anonymization-settings/application/use-cases/anonymize-text-for-org/anonymize-text-for-org.use-case';
import { AnonymizeTextForOrgCommand } from 'src/domain/anonymization-settings/application/use-cases/anonymize-text-for-org/anonymize-text-for-org.command';
import { reportUnexpectedError } from 'src/common/errors/report-unexpected-error.helper';
import { ContextService } from 'src/common/context/services/context.service';
import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import type { RunProfileInput } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';
import { RunAnonymizationUnavailableError } from 'src/domain/runs/application/runs.errors';
import type { RunExecutionOutcome } from 'src/domain/runs/application/models/run-execution-outcome.model';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { getRequiredUserContext } from 'src/common/context/required-context';
import {
  startThreadTitle,
  type PendingThreadTitle,
} from 'src/domain/runs/application/util/pending-thread-title.util';

@Injectable()
export class ExecuteRunAndSetTitleUseCase {
  private readonly logger = new Logger(ExecuteRunAndSetTitleUseCase.name);

  constructor(
    private readonly executeRunUseCase: ExecuteRunUseCase,
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly generateAndSetThreadTitleUseCase: GenerateAndSetThreadTitleUseCase,
    private readonly anonymizeTextForOrgUseCase: AnonymizeTextForOrgUseCase,
    private readonly contextService: ContextService,
    private readonly admitPaidCallUseCase: AdmitPaidCallUseCase,
  ) {}

  async *execute(
    command: ExecuteRunAndSetTitleCommand,
  ): AsyncGenerator<RunEvent> {
    try {
      yield runSessionEvent(command.threadId, true);
      yield* this.executeRun(command);
    } catch (error) {
      this.logger.error(
        { err: error instanceof Error ? error : new Error(String(error)) },
        'Error in executeRunAndSetTitle',
      );
      // The SSE response was committed as 200 before the run started, so the
      // global exception filter never sees this failure — report it here or
      // provider outages produce no AppSignal incident at all (AYC-653).
      reportUnexpectedError(error);
      yield runErrorEvent(error, command.threadId);
    } finally {
      yield runSessionEvent(command.threadId, false);
    }
  }

  private async *executeRun(
    command: ExecuteRunAndSetTitleCommand,
  ): AsyncGenerator<RunEvent> {
    const { thread } = await this.findThreadUseCase.execute(
      new FindThreadQuery(command.threadId),
    );
    const shouldGenerateTitle = thread.messages.length === 0;
    // The run's model, not the thread's: fair use may have switched it to a free one.
    let runModel: LanguageModel | undefined;
    const messages = await this.executeRunUseCase.execute(
      new ExecuteRunCommand({
        threadId: command.threadId,
        input: command.input,
        profile: this.runProfile(),
        streaming: command.streaming,
        signal: command.signal,
        onModelAdmitted: (model) => {
          runModel = model;
        },
      }),
    );
    if (shouldGenerateTitle) {
      yield* this.streamRunWithTitle(messages, command, thread, runModel);
    } else {
      yield* this.streamRunItems(messages, command.threadId);
    }
  }

  /** The pane and the web app share this entry point; the session says which. */
  private runProfile(): RunProfileInput {
    const surface = this.contextService.get('client') ?? 'web';
    return SURFACE_REGISTRY[surface].run.profile;
  }

  // Starts only once ExecuteRunUseCase admitted the run, so a rejected run
  // never pays for a title.
  private async *streamRunWithTitle(
    messages: AsyncGenerator<RunStreamItem, RunExecutionOutcome | void, void>,
    command: ExecuteRunAndSetTitleCommand,
    thread: Thread,
    model: LanguageModel | undefined,
  ): AsyncGenerator<RunEvent> {
    const title = startThreadTitle((signal) =>
      this.generateTitle(command, thread, model, signal),
    );
    let completed = false;
    try {
      const outcome = yield* this.streamRunItems(
        messages,
        command.threadId,
        title,
      );
      completed = outcome !== 'aborted';
    } finally {
      if (!completed) title.discard();
    }
  }

  private async *streamRunItems(
    messages: AsyncGenerator<RunStreamItem, RunExecutionOutcome | void, void>,
    threadId: UUID,
    title?: PendingThreadTitle,
  ): AsyncGenerator<RunEvent, RunExecutionOutcome | void, void> {
    let completed = false;
    try {
      for (;;) {
        const next = await messages.next();
        if (next.done) {
          completed = true;
          yield* this.readyTitle(title);
          return next.value;
        }
        yield runStreamItemEvent(next.value, threadId);
        yield* this.readyTitle(title);
      }
    } finally {
      if (!completed) await messages.return(undefined);
    }
  }

  private *readyTitle(title?: PendingThreadTitle): Generator<RunThreadEvent> {
    const event = title?.takeReady();
    if (event) yield event;
  }

  private async generateTitle(
    command: ExecuteRunAndSetTitleCommand,
    thread: Thread,
    model: LanguageModel | undefined,
    signal: AbortSignal,
  ): Promise<RunThreadEvent | null> {
    try {
      // Extract the first user message for title generation
      const firstUserMessage = this.extractUserMessage(command.input);

      if (!firstUserMessage) {
        return null;
      }

      // Anonymize the message if thread is in privacy mode
      const messageForTitle = thread.isAnonymous
        ? await this.anonymizeText(firstUserMessage)
        : firstUserMessage;

      this.logger.log(
        { threadId: command.threadId, isAnonymous: thread.isAnonymous },
        'Generating thread title',
      );

      if (!model) {
        throw new RunNoModelFoundError({
          threadId: command.threadId,
        });
      }
      await this.admitTitleCall(model);

      const title = await this.generateAndSetThreadTitleUseCase.execute(
        new GenerateAndSetThreadTitleCommand({
          thread,
          model,
          message: messageForTitle,
          signal,
        }),
      );

      return title ? this.titleUpdatedEvent(thread.id, title) : null;
    } catch (error) {
      this.logger.warn(
        {
          threadId: command.threadId,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Error in generateTitle',
      );
      return null;
    }
  }

  // The run's own credit gate only runs before its first model call, which
  // may come after the title started.
  private async admitTitleCall(model: LanguageModel): Promise<void> {
    const { userId, orgId } = getRequiredUserContext(this.contextService);
    await this.admitPaidCallUseCase.execute(
      new AdmitPaidCallCommand(
        {
          organizationId: orgId,
          attribution: Attribution.user(userId),
          category: UsageCategory.CHAT,
        },
        TokenPricing.of(model),
      ),
    );
  }

  private titleUpdatedEvent(threadId: UUID, title: string): RunThreadEvent {
    return {
      type: 'thread',
      threadId,
      updateType: 'title_updated',
      title,
      timestamp: new Date().toISOString(),
    };
  }

  private extractUserMessage(input: RunInput): string | undefined {
    if (input instanceof RunUserInput) {
      return input.text;
    }
    return undefined;
  }

  // Throws when anonymization is unavailable: generateTitle's catch then
  // skips the title instead of sending raw PII to the model.
  private async anonymizeText(text: string): Promise<string> {
    const orgId = this.contextService.get('orgId');
    if (!orgId) {
      throw new RunAnonymizationUnavailableError({
        originalError: 'No org context available for anonymization',
      });
    }

    const result = await this.anonymizeTextForOrgUseCase.execute(
      new AnonymizeTextForOrgCommand(text, orgId),
    );
    if (result.replacements.length > 0) {
      this.logger.log(
        {
          originalLength: text.length,
          anonymizedLength: result.anonymizedText.length,
          replacementsCount: result.replacements.length,
        },
        'Anonymized text for title generation',
      );
    }
    return result.anonymizedText;
  }
}
