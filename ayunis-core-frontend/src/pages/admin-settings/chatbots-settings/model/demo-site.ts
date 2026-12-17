import { useMemo, useSyncExternalStore } from 'react';
import type { BotSettings } from './chatbots';

const storageKey = 'ayunis-chatbot-demo-3';

export function publishDemoSettings(settings: BotSettings) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch {
    return;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

function isSettings(value: unknown): value is BotSettings {
  return (
    typeof value === 'object' &&
    value !== null &&
    'design' in value &&
    'placement' in value
  );
}

function parse(raw: string | null) {
  if (!raw) return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    return isSettings(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function useDemoSettings() {
  const raw = useSyncExternalStore(subscribe, () =>
    localStorage.getItem(storageKey),
  );
  return useMemo(() => parse(raw), [raw]);
}
