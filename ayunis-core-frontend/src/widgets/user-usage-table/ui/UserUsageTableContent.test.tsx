import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UserUsageTableContent } from './UserUsageTableContent';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function renderUsage(pageIndex: number, totalPages: number) {
  const onPageChange = vi.fn();
  render(
    <UserUsageTableContent
      users={[]}
      currentPage={pageIndex}
      totalPages={totalPages}
      onPageChange={onPageChange}
    />,
  );
  return onPageChange;
}

describe('Usage table pagination', () => {
  afterEach(cleanup);

  it('lets users jump to any of seven pages and requests the zero-based index', () => {
    const onPageChange = renderUsage(0, 7);
    fireEvent.click(screen.getByRole('button', { name: '6' }));
    expect(onPageChange).toHaveBeenCalledWith(5);
  });

  it('keeps the first, adjacent, and last pages reachable across gaps', () => {
    const onPageChange = renderUsage(5, 12);
    const pages = screen.getAllByRole('button', { name: /^\d+$/ });
    expect(screen.getByRole('button', { current: 'page' })).toBe(
      screen.getByRole('button', { name: '6' }),
    );
    for (const page of pages) fireEvent.click(page);
    expect(onPageChange.mock.calls).toEqual([[0], [4], [5], [6], [11]]);
  });
});
