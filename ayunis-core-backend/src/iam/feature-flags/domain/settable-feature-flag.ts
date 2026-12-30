import { FeatureFlag } from 'src/config/feature-flag';

/**
 * The flags super admins can set for the platform and per org. Voice,
 * external subscriptions and release notes follow server config only. A new
 * flag also goes into `settableFlagConfigReads` in eslint.config.ts, which
 * keeps other code from reading it from config.
 */
export const SETTABLE_FEATURE_FLAGS = [
  FeatureFlag.Recordings,
  FeatureFlag.Memory,
  FeatureFlag.Connectors,
  FeatureFlag.Oparl,
  FeatureFlag.ExcelAddin,
  FeatureFlag.ReadAloud,
  FeatureFlag.SlideDecks,
  FeatureFlag.RemoteEnvironments,
] as const;

export type SettableFeatureFlag = (typeof SETTABLE_FEATURE_FLAGS)[number];

export function isSettableFeatureFlag(
  flag: string,
): flag is SettableFeatureFlag {
  return (SETTABLE_FEATURE_FLAGS as readonly string[]).includes(flag);
}
