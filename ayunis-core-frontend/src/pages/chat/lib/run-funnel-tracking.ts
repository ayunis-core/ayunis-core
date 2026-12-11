import {
  createRunFunnelTracker as createTracker,
  type RunFunnelOptions,
} from '@ayunis/analytics/openpanel';
import { chatToolCards } from '@/pages/chat/ui/agent-run-timeline/lib/tool-card-registrations';
import { openPanel } from '@/shared/lib/openpanel';

/** The OpenPanel run funnel of one run stream on the chat page. */
export function createRunFunnelTracker(
  options: Omit<RunFunnelOptions, 'surfaceTools'>,
) {
  return createTracker(openPanel, { ...options, surfaceTools: chatToolCards });
}
