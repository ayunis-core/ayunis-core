const INTRO_KEY = 'advent_calendar_intro';

export function requestAdventIntro(): void {
  try {
    window.sessionStorage.setItem(INTRO_KEY, '1');
  } catch {
    return;
  }
}

export function isAdventIntroRequested(): boolean {
  try {
    return window.sessionStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearAdventIntroRequest(): void {
  try {
    window.sessionStorage.removeItem(INTRO_KEY);
  } catch {
    return;
  }
}
