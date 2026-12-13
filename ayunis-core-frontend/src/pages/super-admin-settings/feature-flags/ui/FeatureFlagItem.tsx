import { useTranslation } from 'react-i18next';
import type { PlatformFeatureFlagResponseDto } from '@ayunis/api-client/schemas';
import { FeatureFlagSettingItem } from '@/widgets/feature-flag-setting';
import { useSetPlatformFeatureFlag } from '@/pages/super-admin-settings/feature-flags/api/useSetPlatformFeatureFlag';

interface FeatureFlagItemProps {
  flag: PlatformFeatureFlagResponseDto;
  /** Keeps the select from offering a setting that may be stale. */
  isRefreshing: boolean;
}

export default function FeatureFlagItem({
  flag,
  isRefreshing,
}: Readonly<FeatureFlagItemProps>) {
  const { t } = useTranslation('super-admin-settings-feature-flags');
  const { setPlatformFeatureFlag, isSaving } = useSetPlatformFeatureFlag(
    flag.flag,
  );

  return (
    <FeatureFlagSettingItem
      flag={flag.flag}
      serverSetting={flag.serverSetting}
      setting={flag.platformSetting}
      unsetSetting="default"
      enabled={flag.enabled}
      source={flag.source}
      description={t(`state.${flag.enabled ? 'on' : 'off'}`)}
      onChange={setPlatformFeatureFlag}
      disabled={isSaving || isRefreshing}
    />
  );
}
