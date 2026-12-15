import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrgCertificateStatusResponseDto } from '@ayunis/api-client/schemas';
import { CertificateOverviewTable } from './CertificateOverviewTable';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      `${key} ${options?.name ?? ''}`,
  }),
}));

// The menu opens in a portal on pointer events; its items are what matters here.
vi.mock('@ayunis/ui/components/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuContent: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuSeparator: () => <hr data-testid="academy-row-separator" />,
  DropdownMenuItem: ({
    children,
    onClick,
    disabled,
    ...rest
  }: {
    children: ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onClick} disabled={disabled} {...rest}>
      {children}
    </button>
  ),
}));

const anna = (
  overrides: Partial<OrgCertificateStatusResponseDto> = {},
): OrgCertificateStatusResponseDto => ({
  userId: 'anna',
  name: 'Anna Schmidt',
  email: 'anna@example.com',
  completedAt: '2026-01-15T12:00:00Z',
  isExternal: false,
  academyCompletedAt: '2026-01-15T12:00:00Z',
  externalTrainingCompletedOn: null,
  expiresAt: null,
  status: 'valid',
  ...overrides,
});

function renderTable(
  entry: OrgCertificateStatusResponseDto,
  downloadingUserId: string | null = null,
  showRenewalColumn = false,
) {
  const handlers = {
    onDownloadCertificate: vi.fn(),
    onAddExternalTraining: vi.fn(),
    onRemoveExternalTraining: vi.fn(),
  };
  render(
    <CertificateOverviewTable
      entries={[entry]}
      showRenewalColumn={showRenewalColumn}
      downloadingUserId={downloadingUserId}
      {...handlers}
    />,
  );
  return handlers;
}

const item = (action: 'download' | 'add' | 'edit' | 'remove') =>
  screen.queryByTestId(`academy-row-${action}-anna`);

describe('CertificateOverviewTable', () => {
  afterEach(cleanup);

  it('gives every row one actions menu named after the member', () => {
    renderTable(anna());
    const trigger = screen.getByTestId('academy-row-actions-anna');
    expect(trigger.getAttribute('aria-label')).toContain('Anna Schmidt');
  });

  it('shows progress on the menu while that member is downloading', () => {
    renderTable(anna(), 'anna');
    const trigger = screen.getByTestId('academy-row-actions-anna');
    expect(trigger.getAttribute('aria-busy')).toBe('true');
    expect(trigger.querySelector('.animate-spin')).not.toBeNull();
    expect(item('download')?.hasAttribute('disabled')).toBe(true);
  });

  it('shows an external training on its recorded day in every browser time zone', () => {
    // Midnight UTC is still 13 December west of UTC.
    renderTable(
      anna({
        completedAt: '2026-12-14T00:00:00.000Z',
        expiresAt: '2027-12-14T00:00:00.000Z',
        isExternal: true,
      }),
      null,
      true,
    );
    const row = screen.getByTestId('academy-overview-row-anna').textContent;
    expect(row.match(/\b14\b/g)).toHaveLength(2);
    expect(row).not.toMatch(/\b13\b/);
  });

  const day = '2026-03-15';
  const academy = '2026-01-15T12:00:00Z';

  it.each([
    ['only an external training', null, day, true, ['edit', 'remove']],
    ['only an Academy completion', academy, null, false, ['download', 'add']],
    ['a lapsed Academy completion', academy, null, false, ['download', 'add']],
    [
      'both, the training newer',
      academy,
      day,
      true,
      ['download', 'edit', 'remove'],
    ],
    [
      'both, the Academy newer',
      academy,
      day,
      false,
      ['download', 'edit', 'remove'],
    ],
    ['neither', null, null, false, ['add']],
  ] as const)(
    'offers the right menu items for a member with %s',
    (
      _name,
      academyCompletedAt,
      externalTrainingCompletedOn,
      isExternal,
      expected,
    ) => {
      const hasCompletion =
        academyCompletedAt !== null || externalTrainingCompletedOn !== null;
      renderTable(
        anna({
          isExternal,
          academyCompletedAt,
          externalTrainingCompletedOn,
          completedAt: hasCompletion ? academy : null,
          status: hasCompletion ? 'valid' : 'not_passed',
        }),
      );
      expect(
        screen.queryByTestId('academy-overview-external-anna') !== null,
      ).toBe(isExternal);
      // The divider only separates the Academy download from the training items.
      expect(screen.queryByTestId('academy-row-separator') !== null).toBe(
        academyCompletedAt !== null,
      );
      for (const action of ['download', 'add', 'edit', 'remove'] as const) {
        expect(item(action) !== null).toBe(
          (expected as readonly string[]).includes(action),
        );
      }
    },
  );

  it('hands each menu item to its handler with the member', () => {
    const external = renderTable(
      anna({ isExternal: true, externalTrainingCompletedOn: '2026-03-15' }),
    );
    item('edit')?.click();
    item('remove')?.click();
    const member = { userId: 'anna', name: 'Anna Schmidt' };
    expect(external.onAddExternalTraining).toHaveBeenCalledWith(member);
    expect(external.onRemoveExternalTraining).toHaveBeenCalledWith(member);
    cleanup();

    const academy = renderTable(anna());
    item('download')?.click();
    expect(academy.onDownloadCertificate).toHaveBeenCalledWith('anna');
  });
});
