import type { UUID } from 'crypto';
import { AnonymizationInputTooLongError } from 'src/common/anonymization/application/anonymization.errors';
import { ProviderUnavailableError } from 'src/common/errors/provider.errors';
import type { AnonymizeTextForThreadUseCase } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.use-case';
import { AnonymizeTextForThreadCommand } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.command';
import { ThreadPiiMaskThreadMissingError } from 'src/domain/thread-pii-masks/application/thread-pii-masks.errors';
import type { ThreadPiiMask } from 'src/domain/thread-pii-masks/domain/thread-pii-mask.entity';
import { RunAnonymizationUnavailableError } from 'src/domain/runs/application/runs.errors';

/**
 * Anonymizes text the user wrote in an anonymous chat. Any failure other than
 * an over-long input, a provider outage or a deleted thread means the text
 * must not be stored.
 */
export async function anonymizeUserText(
  anonymizeTextForThread: AnonymizeTextForThreadUseCase,
  params: { text: string; orgId: UUID; threadId: UUID },
): Promise<{ anonymizedText: string; masks: ThreadPiiMask[] }> {
  try {
    const result = await anonymizeTextForThread.execute(
      new AnonymizeTextForThreadCommand(
        params.text,
        params.orgId,
        params.threadId,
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
        originalError: error instanceof Error ? error.message : 'Unknown error',
      },
      error,
    );
  }
}
