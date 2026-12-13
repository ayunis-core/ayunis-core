import type { ResolvedFeatureFlag } from './feature-flag-resolution';
import type { SettableFeatureFlag } from './settable-feature-flag';

/**
 * A flag for one org: the setting of each level (`null` when not set) and
 * the state the org gets, with the level that decided it.
 */
export interface OrgFeatureFlagState extends ResolvedFeatureFlag {
  flag: SettableFeatureFlag;
  server: boolean | null;
  platform: boolean | null;
  org: boolean | null;
}
