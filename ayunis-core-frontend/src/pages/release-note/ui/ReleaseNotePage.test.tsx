import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReleaseNoteResponseDto } from '@ayunis/api-client/schemas';
import type * as ReleaseNotes from '@/features/release-notes';
import ReleaseNotePage from './ReleaseNotePage';

const mocks = vi.hoisted(() => ({ markRead: vi.fn(), track: vi.fn() }));
vi.mock('@/shared/lib/openpanel', () => ({
  openPanel: { track: mocks.track },
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { date?: string }) =>
      values?.date ? `${key}:${values.date}` : key,
    i18n: { language: 'de' },
  }),
}));
vi.mock('@/layouts/app-layout', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/layouts/content-area-layout/ui/ContentAreaLayout', () => ({
  default: (props: { contentHeader: ReactNode; contentArea: ReactNode }) => (
    <div>
      {props.contentHeader}
      {props.contentArea}
    </div>
  ),
}));
vi.mock('@/widgets/content-area-header/ui/ContentAreaHeader', () => ({
  default: (props: { breadcrumbs: { label: string; href?: string }[] }) => (
    <nav data-testid="breadcrumbs">{JSON.stringify(props.breadcrumbs)}</nav>
  ),
}));
vi.mock('@/widgets/markdown', () => ({
  Markdown: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/widgets/chat-starter', () => ({
  ChatStarter: (props: {
    origin?: { kind: string; releaseNoteId?: string };
    placeholder?: string;
  }) => <output data-testid="chat-starter">{JSON.stringify(props)}</output>,
}));
vi.mock('@/features/release-notes', async (importOriginal) => ({
  ...(await importOriginal<typeof ReleaseNotes>()),
  useMarkReleaseNoteRead: () => ({ mutate: mocks.markRead }),
}));
vi.mock('@/pages/release-note/api/useReleaseNote', () => ({
  useReleaseNote: (releaseNote: ReleaseNoteResponseDto) => ({ releaseNote }),
}));

afterEach(() => {
  cleanup();
  mocks.markRead.mockClear();
  mocks.track.mockClear();
});

const ID = '55555555-5555-4555-8555-555555555555';

function releaseNote(
  overrides: Partial<ReleaseNoteResponseDto> = {},
): ReleaseNoteResponseDto {
  return {
    id: ID,
    headline: 'Auto und Max Modus',
    body: 'Neue Chats lassen sich jetzt noch einfacher starten.',
    media: { type: 'image', url: null },
    unread: true,
    date: '2026-11-05',
    ...overrides,
  };
}

function renderPage(overrides: Partial<ReleaseNoteResponseDto> = {}) {
  return render(<ReleaseNotePage releaseNote={releaseNote(overrides)} />);
}

describe('ReleaseNotePage', () => {
  it('shows breadcrumb, kicker, headline, image and body', () => {
    renderPage();

    expect(screen.getByTestId('breadcrumbs').textContent).toBe(
      JSON.stringify([
        { label: 'page.title', href: '/news' },
        { label: 'Auto und Max Modus' },
      ]),
    );
    const detail = screen.getByTestId('release-note-detail');
    expect(detail.textContent).toContain('detail.kicker:5. November 2026');
    expect(detail.textContent).toContain('Neue Chats lassen sich');
    expect(screen.getByTestId('release-note-detail-headline').textContent).toBe(
      'Auto und Max Modus',
    );
    expect(
      screen.getByTestId<HTMLImageElement>('release-note-detail-image').src,
    ).toMatch(new RegExp(`/release-notes/${ID}/image$`));
  });

  it.each([
    ['loom', 'https://www.loom.com/embed/4f7c2d9e1b8a4c6d9e2f1a3b5c7d9e0f'],
    ['vimeo', 'https://player.vimeo.com/video/76979871?h=8272103f6e'],
    ['supercut', 'https://supercut.ai/embed/ayunis/lmJBuUlOgCzHsrBDOWGZz5'],
  ] as const)('embeds a %s video instead of an image', (type, url) => {
    renderPage({ media: { type, url } });

    expect(
      screen.getByTestId<HTMLIFrameElement>('release-note-detail-video').src,
    ).toBe(url);
    expect(screen.queryByTestId('release-note-detail-image')).toBeNull();
  });

  it('marks an unread update read when it is opened, and a read one not again', () => {
    renderPage();
    expect(mocks.markRead).toHaveBeenCalledWith(ID);

    cleanup();
    mocks.markRead.mockClear();
    renderPage({ unread: false });
    expect(mocks.markRead).not.toHaveBeenCalled();
  });

  it('reports the open once, as unread, after the update it read updates the page', () => {
    const { rerender } = renderPage();
    rerender(<ReleaseNotePage releaseNote={releaseNote({ unread: false })} />);

    expect(mocks.track.mock.calls).toEqual([
      [
        'release_note_opened',
        { entry_point: 'direct', was_unread: true, release_note_id: ID },
      ],
    ]);
  });

  it('starts chats about the update', () => {
    renderPage();

    expect(
      JSON.parse(screen.getByTestId('chat-starter').textContent),
    ).toMatchObject({
      origin: { kind: 'release_note', releaseNoteId: ID },
      placeholder: 'detail.chatPlaceholder',
    });
  });
});
