import { Link } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { Button } from '@ayunis/ui/components/button';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import FullScreenMessageLayout from '@/layouts/full-screen-message-layout/ui/FullScreenMessageLayout';
import { CreateWorkspaceDialog } from '@/widgets/create-workspace-dialog';
import { OnboardingTourTarget, TOUR_TARGET } from '@/widgets/onboarding';
import type { Workspace } from '@/features/workspaces';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import { HelpLink } from '@/shared/ui/help-link/HelpLink';
import type { ChatStarterDefaults } from '@/widgets/chat-starter';
import { WorkspacesContent } from './WorkspacesContent';
import { WorkspacesEmptyState } from './WorkspacesEmptyState';

interface WorkspacesPageProps {
  workspaces: Workspace[];
  pagination: { total?: number; limit: number; offset: number };
  currentPage: number;
  chatStarter: ChatStarterDefaults;
}

export default function WorkspacesPage({
  workspaces,
  pagination,
  currentPage,
  chatStarter,
}: Readonly<WorkspacesPageProps>) {
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('workspaces');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const createButton = (
    <Button size="sm" onClick={() => setIsCreateOpen(true)}>
      {t('page.addWorkspace')}
    </Button>
  );

  const spotlitCreateButton = (
    <OnboardingTourTarget name={TOUR_TARGET.createWorkspace}>
      {createButton}
    </OnboardingTourTarget>
  );

  const renderHeaderAction = (action: ReactNode) => (
    <div className="flex min-w-0 w-full flex-wrap items-center justify-end gap-2">
      <HelpLink path="workspaces/" />
      {action}
    </div>
  );

  const createDialog = (
    <CreateWorkspaceDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} />
  );

  if (workspaces.length === 0 && currentPage === 1) {
    return (
      <AppLayout>
        <FullScreenMessageLayout
          header={
            <ContentAreaHeader
              breadcrumbs={[{ label: t('page.title') }]}
              action={renderHeaderAction(createButton)}
            />
          }
        >
          <WorkspacesEmptyState
            action={spotlitCreateButton}
            chatStarter={chatStarter}
          />
        </FullScreenMessageLayout>
        {createDialog}
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <ContentAreaLayout
        contentHeader={
          <ContentAreaHeader
            breadcrumbs={[{ label: t('page.title') }]}
            action={renderHeaderAction(spotlitCreateButton)}
          />
        }
        contentArea={
          <div className="space-y-4">
            <WorkspacesContent workspaces={workspaces} />
            <PaginationControls
              className="mt-6"
              currentPage={currentPage}
              totalPages={Math.ceil((pagination.total ?? 0) / pagination.limit)}
              labels={paginationLabels}
              renderLink={(page, children) => (
                <Link to="/workspaces" search={{ page }}>
                  {children}
                </Link>
              )}
            />
          </div>
        }
      />
      {createDialog}
    </AppLayout>
  );
}
