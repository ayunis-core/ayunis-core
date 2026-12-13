import { FeatureFlag } from 'src/config/feature-flag';

/**
 * The flags super admins can set for the platform and per org. Voice,
 * external subscriptions and release notes follow server config only.
 */
export const SETTABLE_FEATURE_FLAGS = [
  FeatureFlag.Recordings,
  FeatureFlag.Memory,
  FeatureFlag.Connectors,
  FeatureFlag.Oparl,
  FeatureFlag.ExcelAddin,
  FeatureFlag.ReadAloud,
] as const;

export type SettableFeatureFlag = (typeof SETTABLE_FEATURE_FLAGS)[number];

export function isSettableFeatureFlag(
  flag: string,
): flag is SettableFeatureFlag {
  return (SETTABLE_FEATURE_FLAGS as readonly string[]).includes(flag);
}
