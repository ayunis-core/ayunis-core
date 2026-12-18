import { afterEach, describe, expect, it, vi } from 'vitest';
import { createExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';

function stubExcelRun(context: Excel.RequestContext) {
  const run = vi.fn(
    async (callback: (current: Excel.RequestContext) => Promise<unknown>) =>
      callback(context),
  );
  vi.stubGlobal('Excel', { run });
  return run;
}

describe('createExcelWorkbookAdapter', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('validates metadata before queuing and synchronizing workbook contents', async () => {
    const order: string[] = [];
    const loaded = { value: 'metadata' };
    const context = {
      sync: vi.fn(async () => {
        order.push(`sync:${loaded.value}`);
      }),
    } as unknown as Excel.RequestContext;
    stubExcelRun(context);

    const result = await createExcelWorkbookAdapter().runRead({
      loadMetadata: () => {
        order.push('load metadata');
        return loaded;
      },
      validateMetadata: () => {
        order.push('validate metadata');
      },
      loadData: (current) => {
        order.push('load data');
        current.value = 'data';
      },
      project: (current) => {
        order.push('project');
        return current.value;
      },
    });

    expect(result).toBe('data');
    expect(order).toEqual([
      'load metadata',
      'sync:metadata',
      'validate metadata',
      'load data',
      'sync:data',
      'project',
    ]);
    expect(context.sync).toHaveBeenCalledTimes(2);
  });

  it('does not queue workbook contents when metadata validation refuses the range', async () => {
    const context = {
      sync: vi.fn().mockResolvedValue(undefined),
    } as unknown as Excel.RequestContext;
    stubExcelRun(context);
    const loadData = vi.fn();

    await expect(
      createExcelWorkbookAdapter().runRead({
        loadMetadata: () => ({ cells: 20_000 }),
        validateMetadata: () => {
          throw new Error('range too large');
        },
        loadData,
        project: () => 'unreachable',
      }),
    ).rejects.toThrow('range too large');

    expect(loadData).not.toHaveBeenCalled();
    expect(context.sync).toHaveBeenCalledOnce();
  });

  it('synchronizes queued writes before resolving', async () => {
    const order: string[] = [];
    const context = {
      sync: vi.fn(async () => {
        order.push('sync');
      }),
    } as unknown as Excel.RequestContext;
    stubExcelRun(context);

    const result = await createExcelWorkbookAdapter().runWrite(async () => {
      order.push('write');
      return 'written';
    });

    expect(result).toBe('written');
    expect(order).toEqual(['write', 'sync']);
  });
});
