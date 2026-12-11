import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkExcelHostSupport,
  resolveExcelHostSupport,
} from '@/features/excel-workbook/host/excel-host-support';

vi.mock('@/shared/office/office', () => ({
  officeReady: vi.fn().mockResolvedValue(undefined),
  officeUi: vi.fn(() => ({ displayDialogAsync: vi.fn() })),
}));

afterEach(() => vi.unstubAllGlobals());

describe('resolveExcelHostSupport', () => {
  it('accepts Excel only when the required API and dialog are available', () => {
    expect(
      resolveExcelHostSupport({
        host: 'Excel',
        excelApiSupported: true,
        dialogSupported: true,
      }),
    ).toBe('supported');
  });

  it.each([
    [
      { host: 'Outlook', excelApiSupported: true, dialogSupported: true },
      'wrongHost',
    ],
    [
      { host: 'Excel', excelApiSupported: false, dialogSupported: true },
      'unsupportedApi',
    ],
    [
      { host: 'Excel', excelApiSupported: true, dialogSupported: false },
      'unsupportedDialog',
    ],
  ] as const)('rejects unsupported host capabilities', (input, expected) => {
    expect(resolveExcelHostSupport(input)).toBe(expected);
  });
});

describe('checkExcelHostSupport', () => {
  it('rejects hosts below the API level required by bounded workbook reads', async () => {
    const isSetSupported = vi.fn().mockReturnValue(false);
    vi.stubGlobal('Office', {
      context: { host: 'Excel', requirements: { isSetSupported } },
    });

    await expect(checkExcelHostSupport()).resolves.toBe('unsupportedApi');
    expect(isSetSupported).toHaveBeenCalledWith('ExcelApi', '1.2');
  });
});
