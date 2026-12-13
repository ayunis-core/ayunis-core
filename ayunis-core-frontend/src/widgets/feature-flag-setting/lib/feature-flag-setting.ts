/**
 * No saved setting: the platform then uses the built-in default, an org
 * inherits the platform setting.
 */
export type UnsetFeatureFlagSetting = 'default' | 'inherit';

/** A saved setting as the select shows it. */
export type FeatureFlagSetting = UnsetFeatureFlagSetting | 'on' | 'off';

export function toFeatureFlagSetting(
  enabled: boolean | null,
  unset: UnsetFeatureFlagSetting,
): FeatureFlagSetting {
  if (enabled === null) return unset;
  return enabled ? 'on' : 'off';
}

export function toEnabled(setting: FeatureFlagSetting): boolean | null {
  if (setting === 'on') return true;
  if (setting === 'off') return false;
  return null;
}
