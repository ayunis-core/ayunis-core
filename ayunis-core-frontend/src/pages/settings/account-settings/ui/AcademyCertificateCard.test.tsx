import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AcademyAccessMode } from '@ayunis/api-client/schemas';
import type * as AcademyFeature from '@/features/academy';
import { AcademyCertificateCard } from '@/pages/settings/account-settings/ui/AcademyCertificateCard';

const academy = vi.hoisted(() => ({
  progress: undefined as Record<string, unknown> | undefined,
  status: undefined as Record<string, unknown> | undefined,
}));

vi.mock('@/features/academy', async (importOriginal) => ({
  ...(await importOriginal<typeof AcademyFeature>()),
  useIsAcademyAddonActive: () => true,
  useAcademyProgress: () => ({ progress: academy.progress, isLoading: false }),
  useAcademyAccessStatus: () => ({ status: academy.status, isLoading: false }),
}));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const NO_TRAINING = {
  academyCompletedAt: null,
  academyCompletionExpiresAt: null,
  externalTrainingCompletedOn: null,
  trainingCompletedAt: null,
  trainingExpiresAt: null,
  trainingIsExternal: false,
};

describe(AcademyCertificateCard.name, () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-15T12:00:00.000Z'));
    academy.status = {
      mode: AcademyAccessMode.required_annually,
      allowed: true,
    };
  });

  it('reads as not completed for a member with no training at all', () => {
    academy.progress = NO_TRAINING;
    academy.status = {
      mode: AcademyAccessMode.required_annually,
      allowed: false,
    };

    render(<AcademyCertificateCard />);

    expect(screen.getByText('account.status.notPassed')).toBeTruthy();
    expect(screen.getByText('account.notPassedDescription')).toBeTruthy();
  });

  it('reads as valid, with the recorded day, for a member admitted on an external training alone', () => {
    academy.progress = {
      ...NO_TRAINING,
      externalTrainingCompletedOn: '2026-11-20',
      trainingCompletedAt: '2026-11-20T00:00:00.000Z',
      trainingExpiresAt: '2027-11-20T00:00:00.000Z',
      trainingIsExternal: true,
    };

    render(<AcademyCertificateCard />);

    expect(screen.getByText('account.status.valid')).toBeTruthy();
    expect(screen.queryByText('account.notPassedDescription')).toBeNull();
    expect(screen.getAllByText(/20/)).toHaveLength(2);
  });

  it('follows the external training once the Academy completion has expired', () => {
    academy.progress = {
      academyCompletedAt: '2025-03-01T09:00:00.000Z',
      academyCompletionExpiresAt: '2026-03-01T09:00:00.000Z',
      externalTrainingCompletedOn: '2026-11-20',
      trainingCompletedAt: '2026-11-20T00:00:00.000Z',
      trainingExpiresAt: '2027-11-20T00:00:00.000Z',
      trainingIsExternal: true,
    };

    render(<AcademyCertificateCard />);

    expect(screen.getByText('account.status.valid')).toBeTruthy();
    expect(screen.getByText('account.nextRenewal')).toBeTruthy();
    expect(screen.getByText(/2027/)).toBeTruthy();
    expect(screen.queryByText(/2025/)).toBeNull();
  });

  it('still follows the Academy completion when it is the newer one', () => {
    academy.progress = {
      academyCompletedAt: '2026-10-05T09:00:00.000Z',
      academyCompletionExpiresAt: '2027-10-05T09:00:00.000Z',
      externalTrainingCompletedOn: '2026-01-10',
      trainingCompletedAt: '2026-10-05T09:00:00.000Z',
      trainingExpiresAt: '2027-10-05T09:00:00.000Z',
      trainingIsExternal: false,
    };

    render(<AcademyCertificateCard />);

    expect(screen.getByText('account.status.valid')).toBeTruthy();
    expect(screen.getByText(/2027/)).toBeTruthy();
  });
});
