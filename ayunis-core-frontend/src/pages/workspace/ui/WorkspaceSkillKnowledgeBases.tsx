import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import { useWorkspaceKnowledgeBases } from '@/pages/workspace/api/useWorkspaceKnowledgeBases';
import { SkillKnowledgeBasesCard } from '@/widgets/skill-knowledge-bases-card';
import {
  CONTEXT_PAGE_SIZE,
  contextPageCount,
} from './WorkspaceContextList.model';

export function WorkspaceSkillKnowledgeBases({
  workspaceId,
  assignedIds,
  isPending,
  disabled,
  onToggle,
}: Readonly<{
  workspaceId: string;
  assignedIds: string[];
  isPending: boolean;
  disabled: boolean;
  onToggle: (id: string) => void;
}>) {
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('skill');
  const [page, setPage] = useState(1);
  const { knowledgeBases, pagination, isError } = useWorkspaceKnowledgeBases(
    workspaceId,
    { limit: CONTEXT_PAGE_SIZE, offset: (page - 1) * CONTEXT_PAGE_SIZE },
  );
  if (isError)
    return <p role="alert">{t('knowledgeBases.errors.failedToLoad')}</p>;
  return (
    <div>
      <SkillKnowledgeBasesCard
        knowledgeBases={knowledgeBases}
        assignedIds={assignedIds}
        isPending={isPending}
        disabled={disabled}
        onToggle={onToggle}
      />
      <PaginationControls
        className="pt-2"
        labels={paginationLabels}
        currentPage={page}
        totalPages={contextPageCount(pagination)}
        testId="workspace-skill-knowledge-bases"
        onPageChange={setPage}
      />
    </div>
  );
}
