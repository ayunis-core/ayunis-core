import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  PaginationControls,
  type PaginationControlsProps,
} from './PaginationControls';

const labels = { navigation: 'Pages', previous: 'Previous', next: 'Next' };

function renderPageLink(page: number, children: ReactNode): ReactElement {
  return <a href={`?page=${page}`}>{children}</a>;
}

afterEach(cleanup);

describe('PaginationControls', () => {
  it('requires exactly one navigation handler at compile time', () => {
    const pages = { currentPage: 1, totalPages: 8, labels };
    const both = {
      ...pages,
      onPageChange: vi.fn<(page: number) => void>(),
      renderLink: renderPageLink,
    };

    expectTypeOf(pages).not.toExtend<PaginationControlsProps>();
    expectTypeOf(both).not.toExtend<PaginationControlsProps>();
  });

  it.each([0, 1])('hides navigation when totalPages is %i', (totalPages) => {
    render(
      <PaginationControls
        currentPage={1}
        totalPages={totalPages}
        labels={labels}
        onPageChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('requests one-based page numbers and keeps the selected page until the caller updates it', () => {
    const onPageChange = vi.fn();
    const props = { labels, totalPages: 8, onPageChange };
    const { rerender } = render(
      <PaginationControls {...props} currentPage={4} />,
    );

    fireEvent.click(screen.getByRole('button', { name: labels.previous }));
    fireEvent.click(screen.getByRole('button', { name: labels.next }));
    fireEvent.click(screen.getByRole('button', { name: '8' }));

    expect(onPageChange.mock.calls).toEqual([[3], [5], [8]]);
    expect(screen.getByRole('button', { current: 'page' })).toBe(
      screen.getByRole('button', { name: '4' }),
    );
    rerender(<PaginationControls {...props} currentPage={8} />);
    expect(screen.getByRole('button', { current: 'page' })).toBe(
      screen.getByRole('button', { name: '8' }),
    );
  });

  it('does not build fractional links for an invalid current page', () => {
    const renderLink = vi.fn(renderPageLink);
    render(
      <PaginationControls
        currentPage={4.5}
        totalPages={10}
        labels={labels}
        renderLink={renderLink}
      />,
    );
    expect(renderLink).not.toHaveBeenCalled();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('links back to page 1 when the list shrinks to one page', () => {
    render(
      <PaginationControls
        currentPage={4}
        totalPages={1}
        labels={labels}
        renderLink={renderPageLink}
      />,
    );
    expect(screen.getByRole('link', { name: '1' }).getAttribute('href')).toBe(
      '?page=1',
    );
    expect(screen.queryByRole('link', { current: 'page' })).toBeNull();
    expect(screen.queryByRole('link', { name: labels.next })).toBeNull();
  });

  it('hides navigation on a later page while its page count is still unknown', () => {
    render(
      <PaginationControls
        currentPage={4}
        totalPages={0}
        labels={labels}
        renderLink={renderPageLink}
      />,
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('skips missing pages when going back after the list shrinks', () => {
    const onPageChange = vi.fn();
    render(
      <PaginationControls
        currentPage={12}
        totalPages={8}
        labels={labels}
        onPageChange={onPageChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: labels.previous }));
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(8);
  });

  it.each([
    { page: 1, disabled: labels.previous },
    { page: 8, disabled: labels.next },
  ])('blocks out-of-range requests on page $page', ({ page, disabled }) => {
    const onPageChange = vi.fn();
    render(
      <PaginationControls
        currentPage={page}
        totalPages={8}
        labels={labels}
        onPageChange={onPageChange}
      />,
    );
    const control = screen.getByRole<HTMLButtonElement>('button', {
      name: disabled,
    });
    expect(control.disabled).toBe(true);
    fireEvent.click(control);
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it('keeps compact links accessible and never exposes a page-zero link', () => {
    render(
      <PaginationControls
        compact
        currentPage={1}
        totalPages={8}
        labels={labels}
        renderLink={renderPageLink}
      />,
    );
    const previous = screen.getByRole<HTMLButtonElement>('button', {
      name: labels.previous,
    });
    expect(previous.disabled).toBe(true);
    expect(screen.queryByRole('link', { name: labels.previous })).toBeNull();
    expect(
      screen.getByRole('link', { current: 'page' }).getAttribute('href'),
    ).toBe('?page=1');
    expect(
      screen.getByRole('link', { name: labels.next }).getAttribute('href'),
    ).toBe('?page=2');
    expect(screen.getByRole('link', { name: '8' }).getAttribute('href')).toBe(
      '?page=8',
    );
  });
});
