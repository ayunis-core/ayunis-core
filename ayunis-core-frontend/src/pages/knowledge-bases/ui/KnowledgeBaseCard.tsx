import { Button } from '@ayunis/ui/components/button';
import { Trash2 } from 'lucide-react';
import { useDeleteKnowledgeBase } from '@/pages/knowledge-bases/api/useDeleteKnowledgeBase';
import { PermissionGate } from '@/features/permissions';
import { useConfirmation } from '@/widgets/confirmation-modal';
import { useTranslation } from 'react-i18next';
import type { KnowledgeBase } from '@/pages/knowledge-bases/model/openapi';
import { Link } from '@tanstack/react-router';
import { KnowledgeBaseActivationToggle } from '@/widgets/knowledge-base-activation-toggle';
import { ResourceListItem } from '@/shared/ui/resource-list-item';
import { useResourceOwnership } from '@/features/resource-ownership';

interface KnowledgeBaseCardProps {
  knowledgeBase: KnowledgeBase;
}

export default function KnowledgeBaseCard({
  knowledgeBase,
}: Readonly<KnowledgeBaseCardProps>) {
  const { t } = useTranslation('knowledge-bases');
  const { t: tOwnership } = useTranslation('ownership');
  const { t: tCommon } = useTranslation('common');
  const deleteKnowledgeBase = useDeleteKnowledgeBase();
  const { confirm } = useConfirmation();

  function handleDelete() {
    confirm({
      title: t('card.confirmDelete.title'),
      description: t('card.confirmDelete.description', {
        title: knowledgeBase.name,
      }),
      confirmText: t('card.confirmDelete.confirmText'),
      cancelText: t('card.confirmDelete.cancelText'),
      variant: 'destructive',
      onConfirm: () => {
        deleteKnowledgeBase.mutate({ id: knowledgeBase.id });
      },
    });
  }

  const { canManage } = useResourceOwnership('knowledge-base');
  const isCollective =
    knowledgeBase.ownerType === 'team' || knowledgeBase.ownerType === 'org';

  return (
    <ResourceListItem
      testId={`knowledge-base-card-${knowledgeBase.id}`}
      renderTitle={(className) => (
        <Link
          to="/knowledge-bases/$id"
          params={{ id: knowledgeBase.id }}
          className={className}
        >
          {knowledgeBase.name}
        </Link>
      )}
      description={knowledgeBase.description}
      actions={
        <>
          <KnowledgeBaseActivationToggle
            knowledgeBaseId={knowledgeBase.id}
            isActive={knowledgeBase.isActive}
            testId={`knowledge-base-active-toggle-${knowledgeBase.id}`}
            disabled={isCollective && !canManage(knowledgeBase)}
            tooltip={
              isCollective ? tOwnership('activation.managedByOwner') : undefined
            }
          />
          {(!isCollective || canManage(knowledgeBase)) && (
            <PermissionGate permission="manage_knowledge_bases">
              <Button
                variant="destructive-ghost"
                size="icon"
                onClick={handleDelete}
                disabled={deleteKnowledgeBase.isPending}
                aria-label={tCommon('common.itemActions.delete', {
                  name: knowledgeBase.name,
                })}
              >
                <Trash2 />
              </Button>
            </PermissionGate>
          )}
        </>
      }
    />
  );
}
