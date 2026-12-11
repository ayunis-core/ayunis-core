import { activeRunsControllerCancel } from '@/shared/api/endpoints';
import { apiFetch } from '@/shared/api/transport';
import { createAuthenticatedRunEndpoints } from '@ayunis/run-client';

export const threadRunEndpoints = createAuthenticatedRunEndpoints(
  apiFetch,
  (threadId) => activeRunsControllerCancel(threadId),
);
