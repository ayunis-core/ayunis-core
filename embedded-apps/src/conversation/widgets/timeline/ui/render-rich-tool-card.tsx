import type { ReactNode } from 'react';
import type { ToolCallDecision } from '@/shared/api';
import type { ToolCardProps } from '@/conversation/shared/model/tool-cards.ts';
import ToolCallConfirmationCard from '@/conversation/widgets/timeline/ui/ToolCallConfirmationCard';
import type { ToolCards } from '@/conversation/shared/model/tool-card-types.ts';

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
    return (
      <ToolCallConfirmationCard
        toolUse={toolUse}
        result={result}
        decision={decision}
      />
    );
  }

  const Card = toolCards.get(toolUse.name)?.render;
  return Card ? <Card {...props} /> : null;
}
