import type { PreparedRun } from 'src/domain/runs/application/models/run-assembly.model';
import { RunInvalidInputError } from 'src/domain/runs/application/runs.errors';
import type { RunUserInput } from 'src/domain/runs/domain/run-input.entity';

/** Returns whether the message has text. */
export function validateUserInput(
  prepared: Pick<PreparedRun, 'model' | 'skillInstructions'>,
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
