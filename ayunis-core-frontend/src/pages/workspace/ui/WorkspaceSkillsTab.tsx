import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from '@tanstack/react-router';
import { Pin, Sparkles, Trash2 } from 'lucide-react';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { Button } from '@ayunis/ui/components/button';
import { ItemGroup } from '@ayunis/ui/components/item';
import { Switch } from '@ayunis/ui/components/switch';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { useWorkspaceSkills } from '@/pages/workspace/api/useWorkspaceSkills';
import type { SkillResponseDto } from '@ayunis/api-client/schemas';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import { SkillListItem } from '@/shared/ui/skill-list-item';
import { WorkspaceContextEmpty } from './WorkspaceContextList';
import {
  CONTEXT_PAGE_SIZE,
  contextPageCount,
} from './WorkspaceContextList.model';
import { useWorkspaceContextActions } from '@/pages/workspace/api/useWorkspaceContextActions';
import { SkillCreateDialog } from '@/widgets/resource-create-dialog';
import { OnboardingTourTarget, TOUR_TARGET } from '@/widgets/onboarding';

export function WorkspaceSkillsTab({
  workspaceId,
  canManage,
}: Readonly<{ workspaceId: string; canManage: boolean }>) {
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('workspace');
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const listParams = {
    limit: CONTEXT_PAGE_SIZE,
    offset: (page - 1) * CONTEXT_PAGE_SIZE,
  };
  const { skills, pagination, isLoading } = useWorkspaceSkills(
    workspaceId,
    listParams,
  );
  // A later page emptied by deletes keeps only the pager, which links back.
  const isEmpty =
    !isLoading && skills.length === 0 && (page === 1 || !pagination);
  const actions = useWorkspaceContextActions(workspaceId);

  const addButton = (
    <OnboardingTourTarget name={TOUR_TARGET.workspaceSkill}>
      <SkillCreateDialog
        buttonText={t('context.skills.create')}
        buttonTestId="workspace-skill-create"
        workspaceId={workspaceId}
        onCreate={async (data) => {
          const skill = await actions.createSkill(data);
          await navigate({
            to: '/workspaces/$workspaceId/skills/$skillId',
            params: { workspaceId, skillId: skill.id },
          });
        }}
      />
    </OnboardingTourTarget>
  );

  return (
    <section className="space-y-3">
      {canManage ? <div className="flex justify-end">{addButton}</div> : null}
      {isLoading ? <p>{t('context.addDialog.loading')}</p> : null}
      {isEmpty ? (
        <WorkspaceContextEmpty
          icon={<Sparkles />}
          title={t('context.skills.emptyTitle')}
          description={t('context.skills.empty')}
        />
      ) : null}
      {skills.length > 0 ? (
        <ItemGroup className="gap-2">
          {skills.map((skill) => (
            <SkillListItem
              key={skill.id}
              testId={`workspace-skill-${skill.id}`}
              title={skill.name}
              description={skill.shortDescription}
              onClick={() =>
                void navigate({
                  to: '/workspaces/$workspaceId/skills/$skillId',
                  params: { workspaceId, skillId: skill.id },
                })
              }
              actions={
                canManage ? (
                  <WorkspaceSkillActions skill={skill} actions={actions} />
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {skill.isActive
                      ? t('context.skills.active')
                      : t('context.skills.inactive')}
                  </span>
                )
              }
            />
          ))}
        </ItemGroup>
      ) : null}
      <PaginationControls
        className="pt-2"
        labels={paginationLabels}
        currentPage={page}
        totalPages={contextPageCount(pagination)}
        testId="workspace-skills-pagination"
        onPageChange={setPage}
      />
    </section>
  );
}

function WorkspaceSkillActions({
  skill,
  actions,
}: Readonly<{
  skill: SkillResponseDto;
  actions: ReturnType<typeof useWorkspaceContextActions>;
}>) {
  const { t } = useTranslation('workspace');
  const { deleteSkill, setSkillActive, setSkillPinned, isChangingSkillState } =
    actions;

  return (
    <>
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          {skill.isActive
            ? t('context.skills.active')
            : t('context.skills.inactive')}
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <Switch
                data-testid={`workspace-skill-active-${skill.id}`}
                checked={skill.isActive}
                disabled={isChangingSkillState}
                onCheckedChange={(isActive) =>
                  setSkillActive({ skillId: skill.id, isActive })
                }
              />
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            {t('context.skills.activeTooltip')}
          </TooltipContent>
        </Tooltip>
      </div>
      {skill.isActive ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              data-testid={`workspace-skill-pin-${skill.id}`}
              disabled={isChangingSkillState}
              aria-label={
                skill.isPinned
                  ? t('context.skills.unpin')
                  : t('context.skills.pin')
              }
              onClick={() =>
                setSkillPinned({
                  skillId: skill.id,
                  isPinned: !skill.isPinned,
                })
              }
            >
              <Pin className={skill.isPinned ? 'fill-current' : ''} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {skill.isPinned
              ? t('context.skills.unpin')
              : t('context.skills.pin')}
          </TooltipContent>
        </Tooltip>
      ) : null}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="destructive-ghost"
            size="icon"
            aria-label={t('context.skills.delete')}
            data-testid={`workspace-skill-delete-${skill.id}`}
            onClick={() => deleteSkill(skill.id)}
          >
            <Trash2 />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('context.skills.delete')}</TooltipContent>
      </Tooltip>
    </>
  );
}
