import { describe, expect, it } from 'vitest';
import { createWorkbookSourceSnapshotRegistry } from '@/features/excel-workbook/shared/model/workbook-source-snapshot';

function source(address: string) {
  return {
    kind: 'fixed' as const,
    worksheetName: 'Overview',
    address,
    rowIndex: 0,
    columnIndex: 0,
    rowCount: 2,
    columnCount: 1,
    values: [['Name'], ['Planning']],
    formulas: [['Name'], ['Planning']],
  };
}

describe('createWorkbookSourceSnapshotRegistry', () => {
  it('keeps only bounded immutable source snapshots', () => {
    let nextId = 0;
    const registry = createWorkbookSourceSnapshotRegistry(
      () => `snapshot-${++nextId}`,
      2,
    );
    const first = source('Overview!A1:A2');
    const firstId = registry.capture(first);
    registry.capture(source('Overview!B1:B2'));
    const lastId = registry.capture(source('Overview!C1:C2'));

    first.formulas[1][0] = 'Changed outside the registry';

    expect(registry.get(firstId)).toBeUndefined();
    expect(registry.get(lastId)?.formulas[1]?.[0]).toBe('Planning');
    registry.clear();
    expect(registry.get(lastId)).toBeUndefined();
  });
});
