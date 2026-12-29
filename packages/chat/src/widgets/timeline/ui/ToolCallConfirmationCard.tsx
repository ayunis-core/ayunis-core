import { Plug } from 'lucide-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import type { ToolUseMessageContentResponseDto as ToolUseMessageContent } from '@ayunis/api-client/schemas';
import type { ToolCallDecision } from '@ayunis/api-client';
import { upstreamToolName } from '#/widgets/timeline/lib/format-tool-name.ts';
import { useToolCallConfirmation } from '#/widgets/timeline/model/tool-call-confirmation.ts';
import {
  DecisionActions,
  DecisionBadge,
  useConfirmationState,
} from './tool-call-decision';

interface ToolCallConfirmationCardProps {
  toolUse: ToolUseMessageContent;
  /** Present once the call has a result. */
  result?: string;
  decision?: ToolCallDecision;
}

export default function ToolCallConfirmationCard({
  toolUse,
  result,
  decision,
}: Readonly<ToolCallConfirmationCardProps>) {
  const { canDecide } = useToolCallConfirmation();
  const { shownDecision, state } = useConfirmationState(
    toolUse.id,
    result,
    decision,
  );
  const integration = toolUse.integration;

  return (
    <Item
      variant="outline"
      className="my-2 w-full"
      data-testid="tool-confirmation"
      data-tool-call-id={toolUse.id}
      data-state={state}
    >
      <ItemMedia variant="icon">
        <IntegrationIcon logoUrl={integration?.logoUrl ?? undefined} />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ToolIdentity toolUse={toolUse} />
      </ItemContent>
      {shownDecision && (
        <ItemActions>
          <DecisionBadge decision={shownDecision} />
        </ItemActions>
      )}
      <pre className="basis-full max-h-48 overflow-auto rounded-md bg-muted/50 p-2 text-xs font-mono whitespace-pre-wrap break-words">
        {JSON.stringify(toolUse.params, null, 2)}
      </pre>
      {state === 'pending' && canDecide && (
        <DecisionActions toolCallId={toolUse.id} offerAlwaysAllow />
      )}
    </Item>
  );
}

function ToolIdentity({
  toolUse,
}: Readonly<{ toolUse: ToolUseMessageContent }>) {
  return (
    <>
      {toolUse.integration && (
        <ItemDescription>{toolUse.integration.name}</ItemDescription>
      )}
      <ItemTitle className="font-mono">
        {upstreamToolName(toolUse.name)}
      </ItemTitle>
    </>
  );
}

function IntegrationIcon({ logoUrl }: Readonly<{ logoUrl?: string }>) {
  return logoUrl ? (
    <img src={logoUrl} alt="" className="size-4 rounded-sm object-contain" />
  ) : (
    <Plug />
  );
}
