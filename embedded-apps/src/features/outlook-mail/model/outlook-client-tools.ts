import {
  createClientToolRegistry,
  type ClientToolRegistration,
} from '@/shared/model/client-tools';
import {
  executeOutlookTool,
  isOutlookDraftTool,
  OUTLOOK_TOOL,
  type OutlookToolDependencies,
  type OutlookToolName,
  type OutlookToolOutcome,
} from '@/features/outlook-mail/tools/outlook-tools/index';
import { OutlookDraftCard } from '@/features/outlook-mail/ui/OutlookDraftWidget';

function registerOutlookTool(
  name: OutlookToolName,
): ClientToolRegistration<OutlookToolDependencies, OutlookToolOutcome> {
  return {
    execute: ({ params }, dependencies) =>
      executeOutlookTool(name, params, dependencies),
    render: isOutlookDraftTool(name) ? OutlookDraftCard : undefined,
  };
}

export const outlookClientTools = createClientToolRegistry<
  OutlookToolDependencies,
  OutlookToolOutcome
>(
  Object.fromEntries(
    Object.values(OUTLOOK_TOOL).map((name) => [
      name,
      registerOutlookTool(name),
    ]),
  ),
);
