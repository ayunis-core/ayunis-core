import { useToolCallResult } from '@ayunis/chat/tool-cards';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';

export type CardOutcome = 'created' | 'updated' | 'installed';

/** The outcome a card reported as its call's result, if it did. */
export function reportedOutcome(
  result: string | undefined,
): CardOutcome | null {
  if (result === undefined) return null;
  try {
    const parsed: unknown = JSON.parse(result);
    const outcome =
      typeof parsed === 'object' && parsed !== null && 'outcome' in parsed
        ? parsed.outcome
        : null;
    return outcome === 'created' ||
      outcome === 'updated' ||
      outcome === 'installed'
      ? outcome
      : null;
  } catch {
    return null;
  }
}

/** Spelled out for the model, which otherwise may ask for the confirmation again. */
export function outcomeResult(outcome: CardOutcome, name: string): string {
  return JSON.stringify({
    outcome,
    name,
    message: `The user confirmed in the card: "${name}" has been ${outcome}. It is done and nothing is left to confirm.`,
  });
}

/**
 * Hands a confirmed card's outcome back to the model as its call's result,
 * so the chat goes on after the click. While the call waits for it but a
 * run is active, the card must not be confirmed: the outcome could not be
 * handed back and the chat would stay silent. A call that already has a
 * result, such as one from before cards reported back, is left alone.
 */
export function useCardOutcome(
  content: Pick<ToolUseMessageContent, 'id' | 'name'>,
  result: string | undefined,
) {
  const { canSubmit, submit } = useToolCallResult();
  const waitsForCard = result === undefined;
  return {
    canConfirm: !waitsForCard || canSubmit,
    report: (outcome: CardOutcome, name: string) => {
      if (!waitsForCard || !canSubmit) return;
      submit(
        { id: content.id, name: content.name },
        outcomeResult(outcome, name),
      );
    },
  };
}
