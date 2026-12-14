import { AxiosError } from 'axios';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useExportOrgMembers } from './useExportOrgMembers';

const { exportCsv, saveBlobAs, showError } = vi.hoisted(() => ({
  exportCsv: vi.fn(),
  saveBlobAs: vi.fn(),
  showError: vi.fn(),
}));
vi.mock('@ayunis/api-client', () => ({
  adminUserExportsControllerExportOrgMembers: exportCsv,
}));
vi.mock('@/shared/lib/save-blob-as', () => ({ saveBlobAs }));
vi.mock('@/shared/lib/toast', () => ({ showError }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      key === 'export.fileName' ? 'Localized_members.csv' : key,
  }),
}));

describe('useExportOrgMembers', () => {
  beforeEach(() => vi.clearAllMocks());

  it('downloads the CSV once even when the button is clicked twice', async () => {
    const csv = new Blob(['Name'], { type: 'text/csv' });
    let resolve!: (data: Blob) => void;
    exportCsv.mockReturnValue(
      new Promise<Blob>((done) => {
        resolve = done;
      }),
    );
    const { result } = renderHook(() => useExportOrgMembers());
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.exportMembers();
      void result.current.exportMembers();
    });
    expect(result.current.isExporting).toBe(true);
    await act(async () => {
      resolve(csv);
      await pending;
    });
    expect(exportCsv).toHaveBeenCalledTimes(1);
    expect(saveBlobAs).toHaveBeenCalledWith(csv, 'Localized_members.csv');
    expect(result.current.isExporting).toBe(false);
  });

  it('reports a failure without downloading a file', async () => {
    exportCsv.mockRejectedValue(new Error('network unavailable'));
    const { result } = renderHook(() => useExportOrgMembers());
    await act(() => result.current.exportMembers());
    expect(showError).toHaveBeenCalledWith('export.error');
    expect(saveBlobAs).not.toHaveBeenCalled();
    expect(result.current.isExporting).toBe(false);
  });

  it('tells a rate-limited admin to wait instead of reporting a failure', async () => {
    const error = new AxiosError('Too many exports');
    error.response = {
      status: 429,
      data: new Blob(['{}']),
      headers: {},
    } as AxiosError['response'];
    exportCsv.mockRejectedValue(error);
    const { result } = renderHook(() => useExportOrgMembers());
    await act(() => result.current.exportMembers());
    expect(showError).toHaveBeenCalledWith('export.rateLimited');
    expect(saveBlobAs).not.toHaveBeenCalled();
  });
});
