import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CertificateOverviewActions } from './CertificateOverviewActions';

const { exportState } = vi.hoisted(() => ({
  exportState: { exportOverview: vi.fn(), isExporting: false },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock(
  '@/pages/admin-settings/academy-settings/api/useExportCertificateOverview',
  () => ({ useExportCertificateOverview: () => exportState }),
);

vi.mock('./ExternalTrainingImport', () => ({
  ExternalTrainingImport: () => (
    <button data-testid="academy-training-import" />
  ),
}));

const exportButton = () => screen.getByTestId('academy-overview-export');

describe('CertificateOverviewActions', () => {
  beforeEach(() => {
    exportState.isExporting = false;
    exportState.exportOverview.mockClear();
  });
  afterEach(cleanup);

  it.each([0, 15])(
    'uses the filtered total %i to enable the export, even on an empty page',
    (total) => {
      render(<CertificateOverviewActions total={total} />);
      expect(exportButton().hasAttribute('disabled')).toBe(total === 0);
    },
  );

  it('exports on click', () => {
    render(<CertificateOverviewActions total={3} />);
    exportButton().click();
    expect(exportState.exportOverview).toHaveBeenCalledOnce();
  });

  it('shows progress on the button while an export runs', () => {
    exportState.isExporting = true;
    render(<CertificateOverviewActions total={3} />);
    expect(exportButton().hasAttribute('disabled')).toBe(true);
    expect(exportButton().textContent).toContain('overview.export.loading');
  });

  it('offers the import next to the export, whatever the list holds', () => {
    render(<CertificateOverviewActions total={0} />);
    expect(screen.getByTestId('academy-training-import')).toBeTruthy();
  });
});
