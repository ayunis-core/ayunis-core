/** A saved setting as the select shows it; Default means no saved setting. */
export type FeatureFlagSetting = 'default' | 'on' | 'off';

export function toFeatureFlagSetting(
  enabled: boolean | null,
): FeatureFlagSetting {
  if (enabled === null) return 'default';
  return enabled ? 'on' : 'off';
}

export function toEnabled(setting: FeatureFlagSetting): boolean | null {
  if (setting === 'default') return null;
  return setting === 'on';
}
