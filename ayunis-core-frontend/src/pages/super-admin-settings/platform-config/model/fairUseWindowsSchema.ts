import { z } from 'zod';
import type { TFunction } from 'i18next';
import { isValidFairUseWindowInput } from '@/pages/super-admin-settings/platform-config/lib/fair-use-window-input';

export function createFairUseWindowsSchema(t: TFunction) {
  const value = z.string().refine(isValidFairUseWindowInput, {
    message: t('fairUseWindows.validation.invalid'),
  });
  const window = z.object({ length: value, amountEur: value });
  return z.object({ short: window, long: window });
}
