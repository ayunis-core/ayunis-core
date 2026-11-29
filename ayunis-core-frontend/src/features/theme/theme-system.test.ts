import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTheme } from './getTheme';
import { setTheme } from './setTheme';

type ChangeListener = () => void;

// A controllable stand-in for the OS colour scheme.
function mockSystemScheme(initiallyDark: boolean) {
  const listeners = new Set<ChangeListener>();
  const query = {
    matches: initiallyDark,
    addEventListener: (_: 'change', listener: ChangeListener) =>
      listeners.add(listener),
    removeEventListener: (_: 'change', listener: ChangeListener) =>
      listeners.delete(listener),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => query),
  );
  return {
    switchTo(dark: boolean) {
      query.matches = dark;
      listeners.forEach((listener) => listener());
    },
  };
}

const isDark = () => document.documentElement.classList.contains('dark');

describe('system colour scheme', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    setTheme('light');
    vi.unstubAllGlobals();
  });

  it('follows a dark OS when the user picks system', () => {
    mockSystemScheme(true);

    setTheme('system');

    expect(isDark()).toBe(true);
    expect(getTheme()).toBe('system');
  });

  it('switches live when the OS changes while system is picked', () => {
    const system = mockSystemScheme(false);
    setTheme('system');
    expect(isDark()).toBe(false);

    system.switchTo(true);

    expect(isDark()).toBe(true);
  });

  it('stops following the OS once the user picks a fixed scheme', () => {
    const system = mockSystemScheme(false);
    setTheme('system');
    setTheme('light');

    system.switchTo(true);

    expect(isDark()).toBe(false);
  });
});
