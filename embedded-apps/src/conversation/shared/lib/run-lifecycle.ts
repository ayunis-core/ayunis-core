import {
  createRunClient,
  type RunEndpoints,
  type RunLifecycleOptions,
} from '@ayunis/run-client';

export type {
  RunClient as ChatRunLifecycle,
  RunLifecycleOptions as ChatRunLifecycleOptions,
  RunRequestObserver,
} from '@ayunis/run-client';

export function createChatRunLifecycle(
  endpoints: RunEndpoints,
  options: RunLifecycleOptions = {},
) {
  return createRunClient({ transport: endpoints, ...options });
}
