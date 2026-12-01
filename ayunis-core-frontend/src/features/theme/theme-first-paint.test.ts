import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAppliedTheme } from './setTheme';
import { THEME_PREFERENCES, type ThemePreference } from './theme';
import { THEME_KEY } from './themeKey';
import indexHtml from '/index.html?raw';

const themeScript =
  /<script id="theme-first-paint">([\s\S]*?)<\/script>/.exec(indexHtml)?.[1] ??
  '';

function runThemeScript() {
  if (!themeScript) throw new Error('The first-paint theme script is missing');
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, sonarjs/code-eval -- Executes the repository-owned inline script under test.
  Function(themeScript)();
}

function mockSystemScheme(dark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: dark })),
  );
}

const shownScheme = () =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

// The bundle applies the theme only after it has loaded; until then the page
// must already show the stored scheme or dark users see a white flash.
describe('theme on first paint', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('runs in the head, before the body is painted', () => {
    const head = indexHtml.slice(0, indexHtml.indexOf('</head>'));

    expect(head).toContain('id="theme-first-paint"');
  });

  it.each(
    [...THEME_PREFERENCES, null].flatMap((stored) =>
      [true, false].map((systemDark) => ({ stored, systemDark })),
    ),
  )(
    'shows the scheme the app applies for stored $stored with dark OS $systemDark',
    ({ stored, systemDark }) => {
      mockSystemScheme(systemDark);
      if (stored)
        localStorage.setItem(THEME_KEY, stored satisfies ThemePreference);

      runThemeScript();

      expect(shownScheme()).toBe(getAppliedTheme().resolvedTheme);
    },
  );

  it('stays light when storage is blocked', () => {
    mockSystemScheme(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(runThemeScript).not.toThrow();
    expect(shownScheme()).toBe('light');
  });
});
