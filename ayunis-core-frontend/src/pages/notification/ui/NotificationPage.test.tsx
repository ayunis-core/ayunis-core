import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatStartOrigin } from '@ayunis/chat/surface';
import type { NotificationResponseDto } from '@ayunis/api-client/schemas';
import NotificationPage from './NotificationPage';

const mocks = vi.hoisted(() => ({
  canManageRoutines: true,
  canOpenTeam: true,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@tanstack/react-router', () => ({
  // Keeps the props Button asChild merges in, like data-testid.
  Link: ({
    children,
    to: _to,
    params: _params,
    search: _search,
    ...props
  }: {
    children: ReactNode;
    to: string;
    params?: unknown;
    search?: unknown;
  }) => <a {...props}>{children}</a>,
}));
vi.mock('@/widgets/markdown', () => ({
  Markdown: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@ayunis/chat/notifications', () => ({
  NotificationTypeIcon: () => null,
}));
vi.mock('@/features/notifications', async () => ({
  NotificationMedia: (
    await import('@/features/notifications/ui/NotificationMedia')
  ).NotificationMedia,
  useMarkNotificationRead: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/features/permissions', () => ({
  useMyPermissions: () => ({
    can: (permission: string) =>
      permission === 'manage_routines' && mocks.canManageRoutines,
  }),
  useAuthorization: () => ({}),
  canOpenTeamSettings: () => mocks.canOpenTeam,
}));
vi.mock('@/widgets/chat-starter', () => ({
  ChatStarter: (props: {
    origin?: ChatStartOrigin;
    workspaceId?: string;
    selectedModelId?: string;
  }) => <output data-testid="chat-starter">{JSON.stringify(props)}</output>,
}));
vi.mock('@/pages/notification/api/useNotification', () => ({
  useNotification: () => ({ notification: undefined }),
}));

afterEach(cleanup);

function notification(
  overrides: Partial<NotificationResponseDto> = {},
): NotificationResponseDto {
  return {
    id: '6f0e4a52-8c1b-4f7e-9a51-3d2c1b0a9e8f',
    type: 'routine',
    headline: 'Neue Verordnung zur Grundsteuer',
    subheadline: 'GVBl. NRW vom 07.11.2026',
    body: 'Die Hebesätze ändern sich ab 2027.',
    media: null,
    routineId: '0b7d9c3e-2f4a-4c8e-b1d6-5a9e8f7c6b5a',
    routineThreadId: null,
    workspaceId: null,
    skillId: null,
    teamId: null,
    mcpIntegrationId: null,
    knowledgeBaseId: null,
    readAt: '2026-11-07T08:00:00.000Z',
    createdAt: '2026-11-07T06:35:00.000Z',
    ...overrides,
  };
}

function renderPage(overrides: Partial<NotificationResponseDto> = {}) {
  return render(
    <NotificationPage
      notification={notification(overrides)}
      selectedModelId="medium"
    />,
  );
}

describe('NotificationPage', () => {
  it('starts a chat about the notification outside any workspace', () => {
    renderPage();
    expect(
      JSON.parse(screen.getByTestId('chat-starter').textContent ?? ''),
    ).toMatchObject({
      origin: {
        kind: 'notification',
        notificationId: '6f0e4a52-8c1b-4f7e-9a51-3d2c1b0a9e8f',
      },
      selectedModelId: 'medium',
    });
  });

  it('offers to open the routine that sent it', () => {
    mocks.canManageRoutines = true;
    renderPage();
    expect(screen.getByTestId('notification-open-routine')).toBeTruthy();
  });

  it('hides Open routine once the routine is deleted', () => {
    mocks.canManageRoutines = true;
    renderPage({ routineId: null });
    expect(screen.queryByTestId('notification-open-routine')).toBeNull();
  });

  it('hides Open routine without the manage routines permission', () => {
    mocks.canManageRoutines = false;
    renderPage();
    expect(screen.queryByTestId('notification-open-routine')).toBeNull();
  });

  it('offers to open the team to those who may open the team page', () => {
    mocks.canOpenTeam = true;
    renderPage({
      routineId: null,
      teamId: 'c1d2e3f4-0000-4000-8000-000000000001',
    });
    expect(screen.getByTestId('notification-open-team')).toBeTruthy();
  });

  it('hides Open team from members the team page would turn away', () => {
    mocks.canOpenTeam = false;
    renderPage({
      routineId: null,
      teamId: 'c1d2e3f4-0000-4000-8000-000000000001',
    });
    expect(screen.queryByTestId('notification-open-team')).toBeNull();
  });

  describe('media', () => {
    const renderWithoutSubheadline = (
      overrides: Partial<NotificationResponseDto> = {},
    ) =>
      renderPage({
        headline: 'Routinen sind da',
        subheadline: null,
        routineId: null,
        ...overrides,
      });

    it('leaves out the subheadline when there is none', () => {
      renderWithoutSubheadline();

      expect(
        screen.getByTestId('notification-detail-headline').textContent,
      ).toBe('Routinen sind da');
      expect(
        screen.queryByTestId('notification-detail-subheadline'),
      ).toBeNull();
    });

    it('shows the image from the notification image endpoint', () => {
      renderWithoutSubheadline({ media: { type: 'image', url: null } });

      const image = screen.getByTestId<HTMLImageElement>(
        'notification-detail-image',
      );
      expect(image.src).toMatch(
        new RegExp(`/notifications/${notification().id}/image$`),
      );
      expect(screen.queryByTestId('notification-detail-video')).toBeNull();
    });

    it('embeds a Loom video', () => {
      const url = 'https://www.loom.com/embed/4f7c2d9e1b8a4c6d9e2f1a3b5c7d9e0f';
      renderWithoutSubheadline({ media: { type: 'loom', url } });

      const video = screen.getByTestId<HTMLIFrameElement>(
        'notification-detail-video',
      );
      expect(video.src).toBe(url);
      expect(video.title).toBe('Routinen sind da');
      expect(screen.queryByTestId('notification-detail-image')).toBeNull();
    });

    it('shows no media for a notification without any', () => {
      renderWithoutSubheadline();

      expect(screen.queryByTestId('notification-detail-image')).toBeNull();
      expect(screen.queryByTestId('notification-detail-video')).toBeNull();
    });
  });
});
