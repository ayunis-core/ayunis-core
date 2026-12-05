export type NavigationSection =
  | 'chat'
  | 'news'
  | 'inbox'
  | 'academy'
  | 'advent-calendar'
  | 'marketplace'
  | 'routines'
  | 'recordings'
  | 'settings';

const SETTINGS_PREFIXES = [
  '/settings',
  '/admin-settings',
  '/super-admin-settings',
];

const SECTION_PREFIXES: Record<string, NavigationSection> = {
  '/news': 'news',
  '/inbox': 'inbox',
  '/academy': 'academy',
  '/advent-calendar': 'advent-calendar',
  // Its own navigation is part of the embedded marketplace website.
  '/marketplace': 'marketplace',
  '/routines': 'routines',
  '/recordings': 'recordings',
};

function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * The area of the rail a page belongs to. Everything that is not one of the
 * other areas belongs to chat, whose sub-menu lists workspaces, skills,
 * knowledge, favourites and chats.
 */
export function getNavigationSection(pathname: string): NavigationSection {
  if (SETTINGS_PREFIXES.some((prefix) => isUnder(pathname, prefix))) {
    return 'settings';
  }
  const prefix = Object.keys(SECTION_PREFIXES).find((candidate) =>
    isUnder(pathname, candidate),
  );
  return prefix ? SECTION_PREFIXES[prefix] : 'chat';
}

// Inbox, routines, recordings and settings pass their list to AppLayout
// as `secondaryNav`; chat and news bring theirs from the app sidebar.
const SECTIONS_WITH_SUB_MENU: ReadonlySet<NavigationSection> = new Set([
  'chat',
  'news',
  'inbox',
  'routines',
  'recordings',
  'settings',
]);

/** Areas without sub-items show only the rail. */
export function hasSubMenu(section: NavigationSection): boolean {
  return SECTIONS_WITH_SUB_MENU.has(section);
}

// Areas whose sub-menu lists entries with a title and a second line get
// more room than the chat and settings menus.
const SECTIONS_WITH_WIDE_SUB_MENU: ReadonlySet<NavigationSection> = new Set([
  'news',
  'inbox',
  'routines',
  'recordings',
]);

/** The width of rail and sub-menu together (`--sidebar-width`). */
export function navigationWidth(section: NavigationSection): string {
  return SECTIONS_WITH_WIDE_SUB_MENU.has(section) ? '24rem' : '20rem';
}
