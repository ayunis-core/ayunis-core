import {
  useSkillsControllerFindAll,
  useWorkspaceContextControllerFindContext,
} from '@ayunis/api-client/endpoints';
import type { ChatMenuStatus, ChatSkillItem } from '@ayunis/chat/surface';
import { personalSkillListParams } from '@/shared/api/skill-scopes';
import { queryStatus } from '@/widgets/chat-input';

function combinedStatus(
  ...statuses: readonly ChatMenuStatus[]
): ChatMenuStatus {
  if (statuses.includes('error')) return 'error';
  return statuses.includes('loading') ? 'loading' : 'ready';
}

/** The user's active skills, plus the active skills of the selected workspace. */
export function useNewChatSkills(workspaceId: string | null): {
  items: ChatSkillItem[];
  status: ChatMenuStatus;
} {
  const personalQuery = useSkillsControllerFindAll(personalSkillListParams);
  const workspaceQuery = useWorkspaceContextControllerFindContext(
    workspaceId ?? '',
    { query: { enabled: Boolean(workspaceId) } },
  );
  const personal = (personalQuery.data?.data ?? [])
    .filter((skill) => skill.isActive)
    .map(({ id, name, isPinned }) => ({ id, name, isPinned }));
  const workspace = workspaceId
    ? (workspaceQuery.data?.skills ?? [])
        .filter((skill) => skill.isActive)
        .map(({ id, name, isPinned }) => ({ id, name, isPinned, workspaceId }))
    : [];
  return {
    items: [...personal, ...workspace],
    status: combinedStatus(
      queryStatus(personalQuery),
      workspaceId ? queryStatus(workspaceQuery) : 'ready',
    ),
  };
}
