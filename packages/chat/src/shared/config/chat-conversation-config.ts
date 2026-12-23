import type { ChatConfig } from './chat-config';

export interface ConversationProps<Context = unknown, Outcome = unknown> {
  readonly config: ChatConfig<Context, Outcome>;
  readonly threadId: string;
}
