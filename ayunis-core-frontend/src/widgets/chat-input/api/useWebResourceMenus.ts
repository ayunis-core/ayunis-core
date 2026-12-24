import { useNavigate } from '@tanstack/react-router';
import { useKnowledgeBases } from '@/widgets/chat-input/api/useKnowledgeBases';
import { useAvailableIntegrations } from '@/widgets/chat-input/api/useAvailableIntegrations';
import { queryStatus } from '@/widgets/chat-input/lib/query-status';
import type {
  WebIntegrations,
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
