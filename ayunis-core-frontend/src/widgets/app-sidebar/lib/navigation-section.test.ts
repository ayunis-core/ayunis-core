import { describe, expect, it } from 'vitest';
import { getNavigationSection, hasSubMenu } from './navigation-section';

describe('getNavigationSection', () => {
  it.each([
    ['/chat', 'chat'],
    ['/chats', 'chat'],
    ['/chats/abc', 'chat'],
    ['/workspaces/abc', 'chat'],
    ['/skills', 'chat'],
    ['/knowledge-bases', 'chat'],
  ])('shows the chat sub-menu on %s', (pathname, section) => {
    expect(getNavigationSection(pathname)).toBe(section);
  });

  it.each([
    ['/news', 'news'],
    ['/news/abc', 'news'],
  ])('shows the news sub-menu on %s', (pathname, section) => {
    expect(getNavigationSection(pathname)).toBe(section);
  });

  it.each([
    ['/inbox', 'inbox'],
    ['/inbox/abc', 'inbox'],
    ['/academy', 'academy'],
    ['/advent-calendar', 'advent-calendar'],
    ['/marketplace', 'marketplace'],
    ['/routines', 'routines'],
    ['/routines/abc', 'routines'],
    ['/recordings/abc', 'recordings'],
  ])('keeps the sub-menu empty on %s', (pathname, section) => {
    expect(getNavigationSection(pathname)).toBe(section);
  });

  it.each([
    '/settings/general',
    '/admin-settings',
    '/admin-settings/users',
    '/super-admin-settings/orgs',
  ])('marks %s as a settings area, not the chat area', (pathname) => {
    expect(getNavigationSection(pathname)).toBe('settings');
  });

  it('does not mistake a path that only starts with a section name for it', () => {
    expect(getNavigationSection('/newsletter')).toBe('chat');
  });
});

describe('hasSubMenu', () => {
  it.each([
    'chat',
    'news',
    'inbox',
    'routines',
    'recordings',
    'settings',
  ] as const)('gives the %s area a sub-menu', (section) => {
    expect(hasSubMenu(section)).toBe(true);
  });

  it.each(['marketplace', 'academy', 'advent-calendar'] as const)(
    'collapses to the rail in the %s area',
    (section) => {
      expect(hasSubMenu(section)).toBe(false);
    },
  );
});
