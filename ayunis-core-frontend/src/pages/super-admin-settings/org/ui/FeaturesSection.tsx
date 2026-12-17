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
import { useSuperAdminOrgFeatureFlags } from '@/pages/super-admin-settings/org/api/useSuperAdminOrgFeatureFlags';
import OrgFeatureFlagItem from './OrgFeatureFlagItem';

interface FeaturesSectionProps {
  orgId: string;
}

export default function FeaturesSection({
  orgId,
}: Readonly<FeaturesSectionProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { flags, isLoading, loadFailed, isRefreshing } =
    useSuperAdminOrgFeatureFlags(orgId);

  function renderContent() {
    if (isLoading) {
      return <Skeleton className="h-48 w-full" />;
    }
    if (loadFailed) {
      return (
        <p role="alert" className="text-destructive text-sm">
          {t('features.loadError')}
        </p>
      );
    }
    return (
      <ItemGroup className="gap-2">
        {flags.map((flag) => (
          <OrgFeatureFlagItem
            key={flag.flag}
            orgId={orgId}
            flag={flag}
            isRefreshing={isRefreshing}
          />
        ))}
      </ItemGroup>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('features.title')}</CardTitle>
        <CardDescription>{t('features.description')}</CardDescription>
      </CardHeader>
      <CardContent>{renderContent()}</CardContent>
    </Card>
  );
}
