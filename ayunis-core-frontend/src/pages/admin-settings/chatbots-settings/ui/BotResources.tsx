import { useTranslation } from 'react-i18next';
import { ArrowLeft, Database, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyMedia,
  EmptyDescription,
} from '@ayunis/ui/components/empty';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { useConfirmation } from '@/widgets/confirmation-modal';

type Tab = 'knowledge' | 'skills';

export function ResourceBack({
  tab,
  onBack,
}: Readonly<{ tab: Tab; onBack: () => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Button type="button" variant="ghost" size="sm" onClick={onBack}>
      <ArrowLeft />
      {t(`tabs.${tab}`)}
    </Button>
  );
}

export function ResourceEmpty({ tab }: Readonly<{ tab: Tab }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Empty>
      <EmptyMedia variant="icon">
        {tab === 'knowledge' ? <Database /> : <Sparkles />}
      </EmptyMedia>
      <EmptyHeader>
        <EmptyTitle>{t(`resources.${tab}.title`)}</EmptyTitle>
        <EmptyDescription>{t(`resources.${tab}.empty`)}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function DeleteResource({
  tab,
  name,
  onDelete,
}: Readonly<{ tab: Tab; name: string; onDelete: () => void }>) {
  const { t } = useTranslation(['knowledge-bases', 'skills']);
  const { confirm } = useConfirmation();
  const key = tab === 'knowledge' ? 'knowledge-bases:detail' : 'skills:card';
  const label = t(`${key}.deleteLabel`);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant="destructive-ghost"
          aria-label={label}
          onClick={() =>
            confirm({
              title: t(`${key}.confirmDelete.title`),
              description: t(`${key}.confirmDelete.description`, {
                title: name,
              }),
              confirmText: t(`${key}.confirmDelete.confirmText`),
              cancelText: t(`${key}.confirmDelete.cancelText`),
              variant: 'destructive',
              onConfirm: onDelete,
            })
          }
        >
          <Trash2 />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
