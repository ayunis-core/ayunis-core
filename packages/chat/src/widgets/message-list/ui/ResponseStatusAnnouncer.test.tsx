import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ResponseStatusAnnouncer } from './ResponseStatusAnnouncer';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function status() {
  return screen.getByRole('status');
}

describe('ResponseStatusAnnouncer', () => {
  it('stays silent when a chat opens, finished or still answering', () => {
    const { unmount } = render(
      <ResponseStatusAnnouncer isResponding={false} />,
    );
    expect(status().textContent).toBe('');
    unmount();

    render(<ResponseStatusAnnouncer isResponding />);
    expect(status().textContent).toBe('');
  });

  it('announces when an answer starts and when it is finished', () => {
    const { rerender } = render(
      <ResponseStatusAnnouncer isResponding={false} />,
    );

    rerender(<ResponseStatusAnnouncer isResponding />);
    expect(status().textContent).toBe('chat.responseStarted');

    rerender(<ResponseStatusAnnouncer isResponding={false} />);
    expect(status().textContent).toBe('chat.responseFinished');
  });
});
