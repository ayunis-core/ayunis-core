import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type * as ReactI18next from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OfficeAddinsPage } from './OfficeAddinsPage';

const { excelEnabled } = vi.hoisted(() => ({
  excelEnabled: { current: false },
}));

vi.mock('@/features/feature-toggles', () => ({
  useIsFeatureEnabled: (feature: string) =>
    feature === 'excelAddinEnabled' && excelEnabled.current,
}));

vi.mock('react-i18next', async () => ({
  ...(await vi.importActual<typeof ReactI18next>('react-i18next')),
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/pages/admin-settings/admin-settings-layout', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

beforeEach(() => {
  excelEnabled.current = false;
});

describe('OfficeAddinsPage', () => {
  it('keeps Outlook visible and hides Excel while the flag is off', () => {
    render(<OfficeAddinsPage />);

    expect(screen.getByTestId('outlook-addin-section')).toBeTruthy();
    expect(screen.queryByTestId('excel-addin-section')).toBeNull();
  });

  it('shows separate Outlook and Excel sections while the flag is on', () => {
    excelEnabled.current = true;
    render(<OfficeAddinsPage />);

    expect(screen.getByTestId('outlook-addin-section')).toBeTruthy();
    expect(screen.getByTestId('excel-addin-section')).toBeTruthy();
  });
});
