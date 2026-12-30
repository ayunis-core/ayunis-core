import { useNavigate } from '@tanstack/react-router';
import type { ChatResourceSummary } from '@ayunis/chat/engine';
import { useKnowledgeBases } from '@/widgets/chat-input/api/useKnowledgeBases';
import { useAvailableIntegrations } from '@/widgets/chat-input/api/useAvailableIntegrations';
import { queryStatus } from '@/widgets/chat-input/lib/query-status';
import { useChatResourceSelection } from '@/widgets/chat-input/model/useChatResourceSelection';
import type {
  WebIntegrations,
  WebIntegrationSummary,
  WebKnowledgeBases,
} from '@/widgets/chat-input/model/web-resource-menus';

export function useWebKnowledgeBases(
  selection: Pick<WebKnowledgeBases, 'attached' | 'attach' | 'detach'>,
): WebKnowledgeBases {
  const navigate = useNavigate();
  const query = useKnowledgeBases({ enabled: true });
  return {
    ...selection,
    items: query.knowledgeBases,
    status: queryStatus(query),
    create: () => void navigate({ to: '/knowledge-bases' }),
  };
}

export function useWebIntegrations(
  selection: Pick<WebIntegrations, 'attached' | 'attach' | 'detach'>,
): WebIntegrations {
  const query = useAvailableIntegrations();
  return {
    ...selection,
    items: query.integrations,
    status: queryStatus(query),
  };
}

/** The menus of a chat that doesn't exist yet; what is picked attaches when it starts. */
export function useNewChatResources(): {
  knowledgeBases: WebKnowledgeBases;
  integrations: WebIntegrations;
} {
  const knowledgeBases = useChatResourceSelection<ChatResourceSummary>();
  const integrations = useChatResourceSelection<WebIntegrationSummary>();
  return {
    knowledgeBases: useWebKnowledgeBases(knowledgeBases),
    integrations: useWebIntegrations(integrations),
  };
}
