import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response';
import { GetInferenceCommand } from 'src/domain/models/application/use-cases/get-inference/get-inference.command';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelToolChoice } from 'src/domain/models/domain/value-objects/model-tool-choice.enum';
import { RecordingSummaryGenerationFailedError } from 'src/domain/recordings/application/recordings.errors';
import { CollectUsageAsyncService } from 'src/domain/usage/application/services/collect-usage-async.service';
import {
  InferenceAdmissionGuard,
  type InferencePrincipal,
} from 'src/iam/quotas/application/services/inference-admission-guard.service';

/**
 * One paid model call of a summary run, billed to the run's user: admitted
 * against the org budget and the user's credit limits (fair-use message
 * quotas don't apply) and recorded as their usage. A reply cut off at the
 * token limit is returned, not refused, because it is already billed.
 */
@Injectable()
export class RecordingModelCaller {
  constructor(
    private readonly admission: InferenceAdmissionGuard,
    private readonly getInference: GetInferenceUseCase,
    private readonly collectUsage: CollectUsageAsyncService,
  ) {}

  async call(
    model: LanguageModel,
    billed: InferencePrincipal,
    instructions: string,
    input: string,
  ): Promise<InferenceResponse> {
    await this.admission.ensureModelCallAllowed(billed, model);
    return this.getInference.execute(
      new GetInferenceCommand({
        model,
        instructions,
        messages: [
          new UserMessage({
            threadId: randomUUID(),
            content: [new TextMessageContent(input)],
          }),
        ],
        tools: [],
        toolChoice: ModelToolChoice.AUTO,
        acceptTokenLimitCompletion: true,
        onUsage: (usage) => this.recordUsage(model, usage),
      }),
    );
  }

  // Same contract as the skill text improver: a paid call that reports no
  // usage, or whose usage cannot be persisted, must not hand out its result,
  // or the budget its admission checked is never charged.
  private async recordUsage(
    model: LanguageModel,
    usage: InferenceResponse['meta'],
  ): Promise<void> {
    const reported =
      usage.inputTokens !== undefined || usage.outputTokens !== undefined;
    if (!reported) {
      if (model.consumesCredits) {
        throw new RecordingSummaryGenerationFailedError(
          'paid model call reported no usage',
        );
      }
      return;
    }
    await this.collectUsage.collectCritical(
      model,
      usage.inputTokens ?? 0,
      usage.outputTokens ?? 0,
    );
  }
}

/** The text of a reply, trimmed. */
export function replyTextOf(response: InferenceResponse): string {
  return response.content
    .filter((content) => content instanceof TextMessageContent)
    .map((content) => content.text)
    .join('')
    .trim();
}
