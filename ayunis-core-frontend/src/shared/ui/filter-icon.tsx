import { ListFilter } from 'lucide-react';

/**
 * Filter icon that adds a dot while a filter is active, so the state does not
 * rely on colour alone. Pair it with a trigger label that names the state.
 */
export function FilterIcon({
  active,
  className,
}: Readonly<{ active: boolean; className?: string }>) {
  return (
    <span className="relative inline-flex">
      <ListFilter className={className} />
      {active ? (
        <span
          aria-hidden="true"
          data-testid="filter-active-indicator"
          className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-current ring-1 ring-background"
        />
      ) : null}
    </span>
  );
}
