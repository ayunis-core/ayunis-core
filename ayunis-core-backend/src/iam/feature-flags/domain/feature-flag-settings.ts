import type { SettableFeatureFlag } from './settable-feature-flag';

/** A flag without an entry is not set at that level. */
export type FeatureFlagSettingValues = Partial<
  Record<SettableFeatureFlag, boolean>
>;

/** The saved settings that apply to one org. */
export interface FeatureFlagSettings {
  platform: FeatureFlagSettingValues;
  org: FeatureFlagSettingValues;
}
