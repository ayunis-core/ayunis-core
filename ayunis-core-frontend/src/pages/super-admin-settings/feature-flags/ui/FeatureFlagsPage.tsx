import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { ItemGroup } from '@ayunis/ui/components/item';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import SuperAdminSettingsLayout from '@/pages/super-admin-settings/super-admin-settings-layout';
import { usePlatformFeatureFlags } from '@/pages/super-admin-settings/feature-flags/api/usePlatformFeatureFlags';
import FeatureFlagItem from './FeatureFlagItem';

export default function FeatureFlagsPage() {
  const { t } = useTranslation('super-admin-settings-feature-flags');
  const { flags, isLoading, loadFailed, isRefreshing } =
    usePlatformFeatureFlags();

  function renderContent() {
    if (isLoading) {
      return <Skeleton className="h-48 w-full" />;
    }
    if (loadFailed) {
      return (
        <p role="alert" className="text-destructive text-sm">
          {t('loadError')}
        </p>
      );
    }
    return (
      <ItemGroup className="gap-2">
        {flags.map((flag) => (
          <FeatureFlagItem
            key={flag.flag}
            flag={flag}
            isRefreshing={isRefreshing}
          />
        ))}
      </ItemGroup>
    );
  }

  return (
    <SuperAdminSettingsLayout pageTitle={t('title')}>
      <Card>
        <CardHeader>
          <CardTitle>{t('section.title')}</CardTitle>
          <CardDescription>{t('section.description')}</CardDescription>
        </CardHeader>
        <CardContent>{renderContent()}</CardContent>
      </Card>
    </SuperAdminSettingsLayout>
  );
}
