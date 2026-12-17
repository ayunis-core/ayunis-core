import { useTranslation } from 'react-i18next';
import SuperAdminSettingsLayout from '@/pages/super-admin-settings/super-admin-settings-layout';
import AcademyMinimumModuleSecondsSection from './AcademyMinimumModuleSecondsSection';
import ConsumptionPricesSection from './ConsumptionPricesSection';
import CreditsPerEuroSection from './CreditsPerEuroSection';
import FairUseWindowsSection from './FairUseWindowsSection';

export default function PlatformConfigPage() {
  const { t } = useTranslation('super-admin-settings-platform-config');

  return (
    <SuperAdminSettingsLayout pageTitle={t('title')}>
      <div className="space-y-6">
        <CreditsPerEuroSection />
        <ConsumptionPricesSection />
        <FairUseWindowsSection />
        <AcademyMinimumModuleSecondsSection />
      </div>
    </SuperAdminSettingsLayout>
  );
}
