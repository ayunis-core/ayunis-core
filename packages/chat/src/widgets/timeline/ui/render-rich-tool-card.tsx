import type { ReactNode } from 'react';
import type { ToolCallDecision } from '@ayunis/api-client/schemas';
import type { ToolCardProps } from '#/shared/model/tool-cards.ts';
import EnvironmentRequestCard from './EnvironmentRequestCard';
import ToolCallConfirmationCard from './ToolCallConfirmationCard';
import type { ToolCards } from '#/shared/model/tool-card-types.ts';

const REQUEST_ENVIRONMENT = 'request_environment';

interface RenderRichToolCardOptions extends ToolCardProps {
  readonly decision?: ToolCallDecision;
}

// eslint-disable-next-line sonarjs/function-return-type -- absence of a card is represented by null
export function renderRichToolCard(
  toolCards: ToolCards,
  { decision, ...props }: RenderRichToolCardOptions,
): ReactNode {
  const { toolUse, result } = props;
  if (toolUse.requiresConfirmation) {
    const ConfirmationCard =
      toolUse.name === REQUEST_ENVIRONMENT
        ? EnvironmentRequestCard
        : ToolCallConfirmationCard;
    return (
      <ConfirmationCard toolUse={toolUse} result={result} decision={decision} />
    );
  }

  const Card = toolCards.get(toolUse.name)?.render;
  return Card ? <Card {...props} /> : null;
}
