import type {
  ChatStartOptions,
  ChatThreadCreateOptions,
} from '@ayunis/chat/engine';
import type {
  WebIntegrations,
  WebKnowledgeBases,
} from '@/widgets/chat-input/model/web-resource-menus';

/** What a new chat starts with besides its message: where it is filed and what was picked for it. */
export function newChatStartOptions(
  thread: ChatThreadCreateOptions,
  resources: {
    readonly knowledgeBases: Pick<WebKnowledgeBases, 'attached'>;
    readonly integrations: Pick<WebIntegrations, 'attached'>;
  },
): ChatStartOptions {
  return {
    thread,
    knowledgeBases: resources.knowledgeBases.attached,
    integrations: resources.integrations.attached,
  };
}
