import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FeatureFlag } from 'src/config/features.config';
import {
  isMemoryAvailable,
  type PermittedLanguageModel,
} from 'src/domain/models/domain/permitted-model.entity';
import type { RunProfileInput } from 'src/domain/runs/application/run-profiles/run-profile-input';

/** What a run may know about its user from outside the current chat. */
export interface PersonalContextAccess {
  readonly memory: boolean;
  /** The user's earlier chats: `chat_list`, `chat_grep` and `chat_read`. */
  readonly chatHistory: boolean;
}

/**
 * The one gate for personal context. Anonymous runs never get it
 * (anonymization does not cover the system prompt, and stored memory would
 * hold `{{pii:…}}` placeholders that mean nothing outside the thread), nor
 * runs while the feature is off, and each part only when the effective grant
 * of the run's model allows it. Memory is for chat runs only. Chat history
 * needs no profile check: only profiles whose surface lists `chatHistory` in
 * `SURFACE_REGISTRY` carry the capability, and they see all of the user's
 * chats whichever surface started them. Memory follows `isMemoryAvailable`,
 * which the onboarding stage also uses, so its hint and the run cannot
 * disagree. Runs resolve it afresh, so a changed grant applies from the next
 * message.
 */
@Injectable()
export class PersonalContextAccessService {
  constructor(private readonly configService: ConfigService) {}

  resolve(params: {
    profile: RunProfileInput;
    isAnonymous: boolean;
    permit: PermittedLanguageModel;
  }): PersonalContextAccess {
    const eligible = !params.isAnonymous && this.isEnabled();
    return {
      memory:
        eligible &&
        params.profile.id === 'chat' &&
        isMemoryAvailable(params.permit),
      chatHistory: eligible && params.permit.chatHistoryAccess,
    };
  }

  private isEnabled(): boolean {
    return Boolean(
      this.configService.get<boolean>(`features.${FeatureFlag.Memory}`),
    );
  }
}
