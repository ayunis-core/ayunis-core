import type { ReactNode } from 'react';
import { Trash } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@ayunis/ui/components/empty';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';

export function WorkspaceContextItem({
  icon,
  title,
  description,
  action,
  testId,
}: Readonly<{
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action: ReactNode;
  testId?: string;
}>) {
  return (
    <Item variant="outline" className="relative" data-testid={testId}>
      <ItemMedia variant="icon">{icon}</ItemMedia>
      <ItemContent>
        <ItemTitle>{title}</ItemTitle>
        {description && <ItemDescription>{description}</ItemDescription>}
      </ItemContent>
      <ItemActions className="relative">{action}</ItemActions>
    </Item>
  );
}

export function WorkspaceContextEmpty({
  icon,
  title,
  description,
  action,
  testId,
}: Readonly<{
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  testId?: string;
}>) {
  return (
    <Empty data-testid={testId}>
      <EmptyMedia variant="icon">{icon}</EmptyMedia>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

export function RemoveButton({
  label,
  onClick,
}: Readonly<{ label: string; onClick: () => void }>) {
  return (
    <Button variant="ghost" size="icon" onClick={onClick} aria-label={label}>
      <Trash className="text-destructive" />
    </Button>
  );
}
