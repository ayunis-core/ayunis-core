import type { ReactNode } from 'react';
import { useOwnerSections } from '@/features/resource-ownership/api/useOwnerSections';
import type { OwnedResource } from '@/features/resource-ownership/model/types';

/** A list split into one headed section per owner. */
export function OwnerSections<T extends OwnedResource & { name: string }>({
  items,
  renderItem,
  testIdPrefix,
}: Readonly<{
  items: readonly T[];
  renderItem: (item: T) => ReactNode;
  testIdPrefix: string;
}>) {
  return (
    <div className="space-y-6">
      {useOwnerSections(items).map((section) => (
        <section
          key={section.key}
          className="space-y-3"
          data-testid={`${testIdPrefix}-section-${section.testIdSuffix}`}
        >
          <h2 className="text-sm font-medium text-muted-foreground">
            {section.heading}
          </h2>
          {section.items.map(renderItem)}
        </section>
      ))}
    </div>
  );
}
