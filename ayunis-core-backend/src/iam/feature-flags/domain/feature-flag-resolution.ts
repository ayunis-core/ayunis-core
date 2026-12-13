import type { SettableFeatureFlag } from './settable-feature-flag';
import { FeatureFlagSource } from './value-objects/feature-flag-source.enum';

/** One flag's setting per level; `null` means the level doesn't set it. */
export interface FeatureFlagLevels {
  server: boolean | null;
  org: boolean | null;
  platform: boolean | null;
  builtInDefault: boolean;
}

export interface ResolvedFeatureFlag {
  enabled: boolean;
  source: FeatureFlagSource;
}

export type ResolvedFeatureFlags = Record<
  SettableFeatureFlag,
  ResolvedFeatureFlag
>;

/**
 * The first level that sets the flag wins: server config, then the org, then
 * the platform, else the built-in default. The org comes before the platform
 * so an org can be an exception to the platform setting; only server config
 * overrides every org.
 */
export function resolveFeatureFlag(
  levels: FeatureFlagLevels,
): ResolvedFeatureFlag {
  if (levels.server !== null) {
    return { enabled: levels.server, source: FeatureFlagSource.SERVER };
  }
  if (levels.org !== null) {
    return { enabled: levels.org, source: FeatureFlagSource.ORG };
  }
  if (levels.platform !== null) {
    return { enabled: levels.platform, source: FeatureFlagSource.PLATFORM };
  }
  return { enabled: levels.builtInDefault, source: FeatureFlagSource.DEFAULT };
}
