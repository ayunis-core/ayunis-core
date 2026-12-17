import type { ReactNode } from 'react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@ayunis/ui/components/item';

// The title link stretches over the whole row so the row's actions can sit
// above it instead of being nested inside an anchor.
const STRETCHED_LINK_CLASS =
  'outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50';

export function ResourceListItem({
  renderTitle,
  description,
  actions,
  testId,
}: Readonly<{
  renderTitle: (className: string) => ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  testId?: string;
}>) {
  return (
    <Item variant="outline" className="relative" data-testid={testId}>
      <ItemContent>
        <ItemTitle>{renderTitle(STRETCHED_LINK_CLASS)}</ItemTitle>
        {description ? <ItemDescription>{description}</ItemDescription> : null}
      </ItemContent>
      {actions ? (
        <ItemActions className="relative z-10">{actions}</ItemActions>
      ) : null}
    </Item>
  );
}
