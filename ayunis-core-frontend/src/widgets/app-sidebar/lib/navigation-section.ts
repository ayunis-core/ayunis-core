export type NavigationSection =
  | 'chat'
  | 'news'
  | 'inbox'
  | 'academy'
  | 'advent-calendar'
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

// Settings pass their sub-menu to AppLayout as `secondaryNav`; chat brings
// its own from the app sidebar.
const SECTIONS_WITH_SUB_MENU: ReadonlySet<NavigationSection> = new Set([
  'chat',
  'settings',
]);

/** Areas without sub-items show only the rail. */
export function hasSubMenu(section: NavigationSection): boolean {
  return SECTIONS_WITH_SUB_MENU.has(section);
}
