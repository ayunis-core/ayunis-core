import { useState } from 'react';
import AppLayout from '@/layouts/app-layout';
import FullScreenMessageLayout from '@/layouts/full-screen-message-layout/ui/FullScreenMessageLayout';
import { useTranslation } from 'react-i18next';
import { useMyPermissions } from '@/features/permissions';
import { useResourceOwnership } from '@/features/resource-ownership';
import { useWorkspaces } from '@/features/workspaces';
import { useMarketplaceControllerGetSkill } from '@/pages/install/api/useFetchMarketplaceSkill';
import { useInstallFromMarketplace } from '@/pages/install/api/useInstallFromMarketplace';
import { installOwnerOptions } from '@/pages/install/lib/install-owner-options';
import { InstallErrorState } from './InstallErrorState';
import { InstallLoadingSkeleton } from './InstallLoadingSkeleton';
import { InstallSkillCard } from './InstallSkillCard';

interface InstallPageProps {
  skillIdentifier: string | undefined;
}

export default function InstallPage({
  skillIdentifier,
}: Readonly<InstallPageProps>) {
  const { t } = useTranslation('install');

  if (!skillIdentifier) {
    return (
      <AppLayout>
        <FullScreenMessageLayout>
          <InstallErrorState
            title={t('error.missingIdentifier.title')}
            description={t('error.missingIdentifier.description')}
          />
        </FullScreenMessageLayout>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <FullScreenMessageLayout>
        <InstallPageContent skillIdentifier={skillIdentifier} />
      </FullScreenMessageLayout>
    </AppLayout>
  );
}

function InstallPageContent({
  skillIdentifier,
}: Readonly<{ skillIdentifier: string }>) {
  const { t } = useTranslation('install');
  const { can, isLoading: isLoadingPermissions } = useMyPermissions();
  const {
    data: skill,
    isLoading,
    isError,
  } = useMarketplaceControllerGetSkill(skillIdentifier);
  const installMutation = useInstallFromMarketplace();
  const ownership = useResourceOwnership('skill');
  const { workspaces, isLoading: areWorkspacesLoading } = useWorkspaces();
  const [ownerKey, setOwnerKey] = useState('personal');
  const ownerOptions = installOwnerOptions({
    ownerOptions: ownership.options,
    canManageSkills: can('manage_skills'),
    workspaces,
  });

  if (isLoading || isLoadingPermissions) {
    return <InstallLoadingSkeleton />;
  }

  if (!can('install_marketplace_skills')) {
    return (
      <InstallErrorState
        title={t('error.noPermission.title')}
        description={t('error.noPermission.description')}
        testId="install-no-permission"
      />
    );
  }

  if (isError || !skill) {
    return (
      <InstallErrorState
        title={t('error.fetchFailed.title')}
        description={t('error.fetchFailed.description')}
      />
    );
  }

  return (
    <InstallSkillCard
      skill={skill}
      ownerOptions={ownerOptions}
      ownerKey={ownerKey}
      onOwnerChange={setOwnerKey}
      onInstall={() => {
        const owner = ownerOptions.find((option) => option.key === ownerKey);
        installMutation.mutate({
          data: {
            identifier: skillIdentifier,
            ...(owner?.selection ?? { ownerType: 'personal' }),
          },
        });
      }}
      isInstalling={installMutation.isPending}
      isOwnerChoiceLoading={ownership.isLoading || areWorkspacesLoading}
    />
  );
}
