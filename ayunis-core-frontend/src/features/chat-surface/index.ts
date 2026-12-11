import { activeRunsControllerCancel } from '@/shared/api/endpoints';
import { apiFetch } from '@/shared/api/transport';
import { createAuthenticatedRunEndpoints } from '@ayunis/chat/runs';

export const threadRunEndpoints = createAuthenticatedRunEndpoints(
  apiFetch,
  (threadId) => activeRunsControllerCancel(threadId),
);
