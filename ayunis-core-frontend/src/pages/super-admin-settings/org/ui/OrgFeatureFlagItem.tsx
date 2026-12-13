import { useTranslation } from 'react-i18next';
import type { OrgFeatureFlagResponseDto } from '@ayunis/api-client/schemas';
import { FeatureFlagSettingItem } from '@/widgets/feature-flag-setting';
import { useSetSuperAdminOrgFeatureFlag } from '@/pages/super-admin-settings/org/api/useSetSuperAdminOrgFeatureFlag';

interface OrgFeatureFlagItemProps {
  orgId: string;
  flag: OrgFeatureFlagResponseDto;
  /** Keeps the select from offering a setting that may be stale. */
  isRefreshing: boolean;
}

export default function OrgFeatureFlagItem({
  orgId,
  flag,
  isRefreshing,
}: Readonly<OrgFeatureFlagItemProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { setOrgFeatureFlag, isSaving } = useSetSuperAdminOrgFeatureFlag(
    orgId,
    flag.flag,
  );

  return (
    <FeatureFlagSettingItem
      flag={flag.flag}
      serverSetting={flag.serverSetting}
      setting={flag.orgSetting}
      unsetSetting="inherit"
      enabled={flag.enabled}
      source={flag.source}
      description={t(`features.state.${flag.enabled ? 'on' : 'off'}`, {
        source: t(`features.source.${flag.source}`),
      })}
      onChange={setOrgFeatureFlag}
      disabled={isSaving || isRefreshing}
    />
  );
}
