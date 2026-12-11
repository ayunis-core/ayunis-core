import { describe, expect, it } from 'vitest';
import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import { createWorksheetDeleter } from '@/features/excel-workbook/tools/worksheet-edit/lib/worksheet-deleter';
import { createWorksheetDeletions } from '@/features/excel-workbook/tools/worksheet-edit/lib/worksheet-deletions';

interface FakeSheet {
  name: string;
  visibility: string;
  /** Range with values. */
  used: string | null;
  /** Range with values or formatting, when wider than `used`. */
  formatted?: string;
  id?: string;
}

const idOf = (sheet: FakeSheet) => sheet.id ?? `id-${sheet.name}`;

function fakeWorkbook(sheets: FakeSheet[], { failDelete = false } = {}) {
  const deleted: string[] = [];
  let pendingDelete: FakeSheet | null = null;
  let onDeleted:
    ((event: { worksheetId: string }) => Promise<void>) | undefined;
  const worksheetOf = (sheet: FakeSheet) => ({
    isNullObject: false,
    load: () => undefined,
    get id() {
      return idOf(sheet);
    },
    get name() {
      return sheet.name;
    },
    get visibility() {
      return sheet.visibility;
    },
    getUsedRangeOrNullObject: (valuesOnly: boolean) => {
      const used = valuesOnly ? sheet.used : (sheet.formatted ?? sheet.used);
      return {
        isNullObject: used === null,
        address: `${sheet.name}!${used}`,
        load: () => undefined,
      };
    },
    delete: () => {
      pendingDelete = sheet;
    },
  });
  const context = {
    workbook: {
      worksheets: {
        load: () => undefined,
        get items() {
          return sheets.map(worksheetOf);
        },
        onDeleted: {
          add: (handler: (event: { worksheetId: string }) => Promise<void>) => {
            onDeleted = handler;
          },
        },
        getItemOrNullObject: (key: string) => {
          const sheet = sheets.find(
            (s) =>
              idOf(s) === key || s.name.toLowerCase() === key.toLowerCase(),
          );
          return sheet
            ? worksheetOf(sheet)
            : { isNullObject: true, load: () => undefined };
        },
      },
    },
    sync: () => {
      const sheet = pendingDelete;
      pendingDelete = null;
      if (!sheet) return Promise.resolve();
      if (failDelete) return Promise.reject(new Error('AccessDenied'));
      sheets.splice(sheets.indexOf(sheet), 1);
      deleted.push(sheet.name);
      return Promise.resolve();
    },
  } as unknown as Excel.RequestContext;
  const adapter: ExcelWorkbookAdapter = {
    runRead: async (operation) => {
      const loaded = await operation.loadMetadata(context);
      await context.sync();
      await operation.validateMetadata(loaded);
      await operation.loadData(loaded);
      await context.sync();
      return operation.project(loaded);
    },
    runWrite: async (operation) => {
      const result = await operation(context);
      await context.sync();
      return result;
    },
  };
  const fireDeleted = (worksheetId: string) => onDeleted?.({ worksheetId });
  return { adapter, deleted, fireDeleted };
}

const workbook = (): FakeSheet[] => [
  { name: 'Overview', visibility: 'Visible', used: 'A1:D8' },
  { name: 'Archive', visibility: 'Visible', used: 'A1:B3' },
];

describe('createWorksheetDeleter', () => {
  it('shows what the worksheet holds and deletes nothing before Apply', async () => {
    const { adapter, deleted } = fakeWorkbook(workbook());

    const result = await createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    ).prepare('archive');

    expect(result).toEqual({
      ok: true,
      prepared: {
        worksheetId: 'id-Archive',
        worksheetName: 'Archive',
        usedAddress: 'Archive!A1:B3',
      },
    });
    expect(deleted).toEqual([]);
  });

  it('deletes the reviewed worksheet after Apply', async () => {
    const sheets = workbook();
    const { adapter, deleted } = fakeWorkbook(sheets);
    const deleter = createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    );
    const prepared = await deleter.prepare('Archive');
    if (!prepared.ok) throw new Error(prepared.code);

    const result = await deleter.apply(prepared.prepared);

    expect(result).toEqual({ ok: true, worksheetName: 'Archive' });
    expect(deleted).toEqual(['Archive']);
    expect(sheets.map(({ name }) => name)).toEqual(['Overview']);
  });

  it("refuses when the worksheet's data grew after Review, and deletes nothing", async () => {
    const sheets = workbook();
    const { adapter, deleted } = fakeWorkbook(sheets);
    const deleter = createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    );
    const prepared = await deleter.prepare('Archive');
    if (!prepared.ok) throw new Error(prepared.code);
    sheets[1].used = 'A1:B40';

    const result = await deleter.apply(prepared.prepared);

    expect(result).toEqual({ ok: false, code: 'target_changed' });
    expect(deleted).toEqual([]);
  });

  it('refuses to delete the only visible worksheet', async () => {
    const { adapter } = fakeWorkbook([
      { name: 'Overview', visibility: 'Visible', used: null },
      { name: 'Lookup', visibility: 'Hidden', used: 'A1:A9' },
    ]);

    const result = await createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    ).prepare('Overview');

    expect(result).toEqual({ ok: false, code: 'last_worksheet' });
  });

  it('refuses a hidden worksheet the user cannot see', async () => {
    const sheets = workbook();
    sheets[1].visibility = 'Hidden';
    const { adapter } = fakeWorkbook(sheets);

    const result = await createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    ).prepare('Archive');

    expect(result).toEqual({ ok: false, code: 'worksheet_hidden' });
  });

  it('reports a deletion Excel rejects, for example in a protected workbook', async () => {
    const { adapter } = fakeWorkbook(workbook(), { failDelete: true });
    const deleter = createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    );
    const prepared = await deleter.prepare('Archive');
    if (!prepared.ok) throw new Error(prepared.code);

    const result = await deleter.apply(prepared.prepared);

    expect(result).toEqual({ ok: false, code: 'delete_failed' });
  });

  it('never deletes a replacement worksheet that took the reviewed name and used range', async () => {
    const sheets = workbook();
    const { adapter, deleted } = fakeWorkbook(sheets);
    const deleter = createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    );
    const prepared = await deleter.prepare('Archive');
    if (!prepared.ok) throw new Error(prepared.code);
    sheets[1] = { ...sheets[1], id: 'id-replacement' };

    const result = await deleter.apply(prepared.prepared);

    expect(result).toEqual({ ok: false, code: 'worksheet_missing' });
    expect(deleted).toEqual([]);
  });

  it('refuses when the reviewed worksheet was deleted, even if Excel reuses its ID', async () => {
    const { adapter, deleted, fireDeleted } = fakeWorkbook(workbook());
    const deleter = createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    );
    const prepared = await deleter.prepare('Archive');
    if (!prepared.ok) throw new Error(prepared.code);
    await fireDeleted('id-Archive');

    const result = await deleter.apply(prepared.prepared);

    expect(result).toEqual({ ok: false, code: 'target_changed' });
    expect(deleted).toEqual([]);
  });

  it('shows a formatted template as not empty', async () => {
    const { adapter } = fakeWorkbook([
      { name: 'Overview', visibility: 'Visible', used: 'A1:D8' },
      {
        name: 'Template',
        visibility: 'Visible',
        used: null,
        formatted: 'A1:F20',
      },
    ]);

    const result = await createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    ).prepare('Template');

    expect(result).toMatchObject({
      ok: true,
      prepared: { usedAddress: 'Template!A1:F20' },
    });
  });

  it('refuses to delete on hosts below ExcelApi 1.7', async () => {
    const { adapter, deleted } = fakeWorkbook(workbook());

    const result = await createWorksheetDeleter(
      adapter,
      () => false,
      createWorksheetDeletions(),
    ).prepare('Archive');

    expect(result).toEqual({ ok: false, code: 'target_unsupported' });
    expect(deleted).toEqual([]);
  });

  it('refuses a worksheet ID in place of its name, so the card cannot target another worksheet', async () => {
    const { adapter, deleted } = fakeWorkbook(workbook());

    const result = await createWorksheetDeleter(
      adapter,
      () => true,
      createWorksheetDeletions(),
    ).prepare('id-Archive');

    expect(result).toEqual({ ok: false, code: 'worksheet_missing' });
    expect(deleted).toEqual([]);
  });
});
