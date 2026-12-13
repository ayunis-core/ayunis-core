import type { ResolvedFeatureFlag } from './feature-flag-resolution';
import type { SettableFeatureFlag } from './settable-feature-flag';

/**
 * A flag at the platform level: its server config and platform setting
 * (`null` when not set), and the state every org without its own setting gets.
 */
export interface PlatformFeatureFlagState extends ResolvedFeatureFlag {
  flag: SettableFeatureFlag;
  server: boolean | null;
  platform: boolean | null;
}
