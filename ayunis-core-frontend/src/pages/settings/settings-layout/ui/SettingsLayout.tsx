import AppLayout from '@/layouts/app-layout/ui/AppLayout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { SettingsSidebar } from '@/pages/settings/settings-layout/ui/SettingsSidebar';

interface SettingsLayoutProps {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}

export default function SettingsLayout({
  title,
  children,
  action,
}: Readonly<SettingsLayoutProps>) {
  const contentHeader = (
    <ContentAreaHeader breadcrumbs={[{ label: title }]} action={action} />
  );

  return (
    <AppLayout secondaryNav={<SettingsSidebar />}>
      <ContentAreaLayout contentHeader={contentHeader} contentArea={children} />
    </AppLayout>
  );
}
