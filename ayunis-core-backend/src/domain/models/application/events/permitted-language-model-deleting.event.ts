import type { UUID } from 'crypto';

/**
 * Emitted inside the transaction that deletes a language-model permit (org
 * or team), after the defaults pointing at it are removed and before the
 * permit row goes. Listeners move whatever still uses the permit in that
 * transaction (threads move to their owner's effective default); a listener
 * failure rolls the deletion back.
 */
export class PermittedLanguageModelDeletingEvent {
  static readonly EVENT_NAME = 'models.permitted-language-model-deleting';

  constructor(
    public readonly orgId: UUID,
    public readonly permittedModelId: UUID,
  ) {}
}
