import {
  isMemoryAvailable,
  type PermittedLanguageModel,
} from 'src/domain/models/domain/permitted-model.entity';

/** What a run may know about its user from outside the current chat. */
export interface PersonalContextAccess {
  readonly memory: boolean;
  /** The user's earlier chats: `chat_list`, `chat_grep` and `chat_read`. */
  readonly chatHistory: boolean;
}

/**
 * Anonymous runs never get personal context (anonymization does not cover the
 * system prompt, and stored memory would hold `{{pii:…}}` placeholders that
 * mean nothing outside the thread), nor runs while the run's org has the
 * feature off, and each part only when the effective grant of the run's model
 * allows it. Memory is for chat runs only. Chat history needs no profile
 * check: only profiles whose surface lists `chatHistory` in
 * `SURFACE_REGISTRY` carry the capability, and they see all of the user's
 * chats whichever surface started them. Memory follows `isMemoryAvailable`,
 * which the onboarding stage also uses, so its hint and the run cannot
 * disagree.
 */
export function personalContextFor(run: {
  isAnonymous: boolean;
  featureEnabled: boolean;
  profileId: string;
  permit: PermittedLanguageModel;
}): PersonalContextAccess {
  const eligible = !run.isAnonymous && run.featureEnabled;
  return {
    memory:
      eligible && run.profileId === 'chat' && isMemoryAvailable(run.permit),
    chatHistory: eligible && run.permit.chatHistoryAccess,
  };
}
