import type { ToolCallDecision } from '@ayunis/api-client/schemas';
import type { ToolCardProps } from '#/shared/model/tool-cards.ts';
import { useTimelinePresentation } from '#/widgets/timeline/model/timeline-presentation.tsx';
import EnvironmentRequestCard from './EnvironmentRequestCard';
import ToolCallConfirmationCard from './ToolCallConfirmationCard';

const REQUEST_ENVIRONMENT = 'request_environment';

export interface ToolCallProps extends ToolCardProps {
  readonly decision?: ToolCallDecision;
  readonly className?: string;
}

function toolCallStatus(props: ToolCallProps) {
  const { toolUse, result, failure, decision } = props;
  if (props.isStreaming) return 'running';
  if (failure) return 'failed';
  const awaiting = !decision && result === undefined;
  return toolUse.requiresConfirmation && awaiting ? 'awaiting' : 'done';
}

/**
 * A tool call as its registered card shows it, or its confirmation card when
 * the call needs the user's approval; nothing for a tool without a card.
 * Without a `className` it adds no box around the card.
 */
export function ToolCall(props: ToolCallProps) {
  const { toolCards } = useTimelinePresentation();
  const { decision, className, ...card } = props;
  const { toolUse } = card;
  const Card = toolCards.get(toolUse.name)?.render;
  if (!toolUse.requiresConfirmation && !Card) return null;
  const ConfirmationCard =
    toolUse.name === REQUEST_ENVIRONMENT
      ? EnvironmentRequestCard
      : ToolCallConfirmationCard;
  return (
    <div
      className={className ?? 'contents'}
      data-tool-name={toolUse.name}
      data-tool-status={toolCallStatus(props)}
    >
      {toolUse.requiresConfirmation ? (
        <ConfirmationCard
          toolUse={toolUse}
          result={card.result}
          decision={decision}
        />
      ) : (
        Card && <Card {...card} />
      )}
    </div>
  );
}
