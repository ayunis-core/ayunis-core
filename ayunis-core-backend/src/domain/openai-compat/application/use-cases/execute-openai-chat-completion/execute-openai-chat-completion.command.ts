import type { UUID } from 'crypto';
import type { OpenAIChatCompletionRequest } from 'src/domain/openai-compat/application/models/openai-request.model';

/** The OpenAI-compatible endpoint authenticates API keys only. */
export interface ChatCompletionPrincipal {
  apiKeyId: UUID;
  orgId: UUID;
}

export class ExecuteOpenAIChatCompletionCommand {
  constructor(
    public readonly request: OpenAIChatCompletionRequest,
    public readonly principal: ChatCompletionPrincipal,
  ) {}
}
