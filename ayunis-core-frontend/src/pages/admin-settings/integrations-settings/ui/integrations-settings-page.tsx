import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ayunis/ui/components/tabs';
import SettingsLayout from '@/pages/admin-settings/admin-settings-layout';
import {
  INTEGRATIONS_TABS,
  type IntegrationsTab,
} from '@/pages/admin-settings/integrations-settings/model/search';
import { HelpLink } from '@/shared/ui/help-link/HelpLink';
import { AddIntegrationMenu } from './add-integration-menu';
import { McpIntegrationsTab } from './mcp-integrations-tab';
import { NativeIntegrationsTab } from './native-integrations-tab';

interface IntegrationsSettingsPageProps {
  readonly tab: IntegrationsTab;
  readonly page: number;
  readonly integrationId?: string;
}

export function IntegrationsSettingsPage({
  tab,
  page,
  integrationId,
}: IntegrationsSettingsPageProps) {
  const { t } = useTranslation('admin-settings-integrations');
  const { t: tLayout } = useTranslation('admin-settings-layout');

  return (
    <SettingsLayout
      title={tLayout('layout.integrations')}
      action={
        <div className="flex gap-2">
          <HelpLink path="settings/admin/integrations/" />
          {tab === 'mcp' && <AddIntegrationMenu showIcon />}
        </div>
      }
    >
      <Tabs value={tab} className="space-y-4">
        <TabsList>
          {INTEGRATIONS_TABS.map((value) => (
            <TabsTrigger key={value} value={value} asChild>
              <Link
                to="/admin-settings/integrations"
                search={{ tab: value }}
                data-testid={`integrations-${value}-tab`}
              >
                {t(`integrations.tabs.${value}`)}
              </Link>
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="native">
          <NativeIntegrationsTab />
        </TabsContent>
        <TabsContent value="mcp">
          <McpIntegrationsTab page={page} integrationId={integrationId} />
        </TabsContent>
      </Tabs>
    </SettingsLayout>
  );
}
