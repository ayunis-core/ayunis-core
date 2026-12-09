import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { Dialog } from '@ayunis/ui/components/dialog';

function closeDialog(): void {
  const { rerender } = render(<Dialog open />);
  rerender(<Dialog open={false} />);
}

describe('Dialog deferred pointer-events cleanup', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.style.pointerEvents = '';
  });

  it('restores body pointer events after the dialog closes', () => {
    closeDialog();
    document.body.style.pointerEvents = 'none';

    vi.advanceTimersByTime(300);

    expect(document.body.style.pointerEvents).toBe('');
  });

  it('leaves body pointer events alone while dialog content is mounted', () => {
    render(<div data-radix-dialog-content="" />);
    closeDialog();
    document.body.style.pointerEvents = 'none';

    vi.advanceTimersByTime(300);

    expect(document.body.style.pointerEvents).toBe('none');
  });

  it('does not throw when the document body is gone', () => {
    closeDialog();
    vi.spyOn(document, 'body', 'get').mockReturnValue(
      null as unknown as HTMLElement,
    );

    expect(() => vi.advanceTimersByTime(300)).not.toThrow();
  });

  it('does not throw on unmount when the document body is gone', () => {
    const { unmount } = render(<Dialog open />);
    unmount();
    vi.spyOn(document, 'body', 'get').mockReturnValue(
      null as unknown as HTMLElement,
    );

    expect(() => vi.advanceTimersByTime(0)).not.toThrow();
  });
});
