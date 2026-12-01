import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ReleaseNotesButton } from './ReleaseNotesButton';

interface BellState {
  toggles?: { releaseNotesEnabled: boolean };
  unreadCount: number;
}

const { state } = vi.hoisted(() => {
  const state: BellState = { unreadCount: 0 };
  return { state };
});

vi.mock('@/features/feature-toggles', () => ({
  useFeatureToggles: () => ({ toggles: state.toggles }),
}));

vi.mock('@/features/release-notes', () => ({
  useUnreadReleaseNoteCount: () => ({ unreadCount: state.unreadCount }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, ...props }: { children: ReactNode; to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useLocation: () => ({ pathname: '/chat' }),
}));

vi.mock('@ayunis/ui/components/sidebar', () => ({
  SidebarMenuButton: ({ children }: { children: ReactNode }) => children,
}));

describe('ReleaseNotesButton', () => {
  afterEach(cleanup);

  beforeEach(() => {
    state.toggles = undefined;
    state.unreadCount = 0;
  });

  it('shows no bell with release notes off', () => {
    state.toggles = { releaseNotesEnabled: false };

    render(<ReleaseNotesButton />);

    expect(screen.queryByTestId('sidebar-product-updates')).toBeNull();
  });

  it('links to the product updates page with release notes on', () => {
    state.toggles = { releaseNotesEnabled: true };

    render(<ReleaseNotesButton />);

    expect(
      screen.getByTestId('sidebar-product-updates').getAttribute('href'),
    ).toBe('/news');
    expect(screen.queryByTestId('sidebar-product-updates-unread')).toBeNull();
  });

  it('shows a dot while a product update is unread', () => {
    state.toggles = { releaseNotesEnabled: true };
    state.unreadCount = 2;

    render(<ReleaseNotesButton />);

    expect(screen.getByTestId('sidebar-product-updates-unread')).toBeTruthy();
  });

  it('shows no bell before the feature toggles are known', () => {
    render(<ReleaseNotesButton />);

    expect(screen.queryByTestId('sidebar-product-updates')).toBeNull();
  });
});
