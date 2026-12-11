import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { useIsFeatureEnabled } from '@/features/feature-toggles';
import SettingsLayout from '@/pages/admin-settings/admin-settings-layout';
import { OfficeAddinCard } from './OfficeAddinCard';
import { OfficeAddinDeployment } from './OfficeAddinDeployment';

export function OfficeAddinsPage() {
  const { t } = useTranslation('admin-settings-integrations');
  const { t: tLayout } = useTranslation('admin-settings-layout');
  const excelEnabled = useIsFeatureEnabled('excelAddinEnabled');
  const wordEnabled = useIsFeatureEnabled('wordAddinEnabled');

  return (
    <SettingsLayout
      breadcrumbs={[
        {
          label: tLayout('layout.integrations'),
          href: '/admin-settings/integrations',
        },
        { label: t('integrations.officeAddins.title') },
      ]}
    >
      <div className="space-y-4">
        <OfficeAddinDeployment />
        <OfficeAddinCard host="outlook" />
        {excelEnabled ? <OfficeAddinCard host="excel" /> : null}
        {wordEnabled ? <OfficeAddinCard host="word" /> : null}
        <Item variant="muted" data-testid="office-add-ins-coming-soon">
          <ItemMedia variant="icon">
            <Sparkles />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>
              {t('integrations.officeAddins.comingSoon.title')}
            </ItemTitle>
            <ItemDescription>
              {t('integrations.officeAddins.comingSoon.description')}
            </ItemDescription>
          </ItemContent>
        </Item>
      </div>
    </SettingsLayout>
  );
}
