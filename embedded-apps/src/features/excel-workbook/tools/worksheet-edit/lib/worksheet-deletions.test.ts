import { describe, expect, it } from 'vitest';
import { createWorksheetDeletions } from '@/features/excel-workbook/tools/worksheet-edit/lib/worksheet-deletions';

type Handler = (event: { worksheetId: string }) => Promise<void>;

describe('createWorksheetDeletions', () => {
  it('registers again after a failed registration, so the ID-reuse guard is armed', async () => {
    const handlers: Handler[] = [];
    let failNextSync = true;
    const context = {
      workbook: {
        worksheets: {
          onDeleted: { add: (handler: Handler) => handlers.push(handler) },
        },
      },
      sync: () => {
        if (!failNextSync) return Promise.resolve();
        failNextSync = false;
        return Promise.reject(new Error('GeneralException'));
      },
    } as unknown as Excel.RequestContext;
    const deletions = createWorksheetDeletions();

    await expect(deletions.watch(context)).rejects.toThrow();
    await deletions.watch(context);
    await handlers.at(-1)?.({ worksheetId: 'id-Archive' });

    expect(handlers).toHaveLength(2);
    expect(deletions.includes('id-Archive')).toBe(true);
  });
});
