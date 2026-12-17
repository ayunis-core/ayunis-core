import { useTranslation } from 'react-i18next';
import SuperAdminSettingsLayout from '@/pages/super-admin-settings/super-admin-settings-layout';
import AcademyMinimumModuleSecondsSection from './AcademyMinimumModuleSecondsSection';
import ConsumptionPricesSection from './ConsumptionPricesSection';
import CreditsPerEuroSection from './CreditsPerEuroSection';
import FairUseLimitsSection from './FairUseLimitsSection';
import FairUseWindowsSection from './FairUseWindowsSection';
import ImageGenerationFairUseSection from './ImageGenerationFairUseSection';
import RecordingFairUseSection from './RecordingFairUseSection';

export default function PlatformConfigPage() {
  const { t } = useTranslation('super-admin-settings-platform-config');

  return (
    <SuperAdminSettingsLayout pageTitle={t('title')}>
      <div className="space-y-6">
        <CreditsPerEuroSection />
        <ConsumptionPricesSection />
        <FairUseWindowsSection />
        <FairUseLimitsSection />
        <ImageGenerationFairUseSection />
        <RecordingFairUseSection />
        <AcademyMinimumModuleSecondsSection />
      </div>
    </SuperAdminSettingsLayout>
  );
}
