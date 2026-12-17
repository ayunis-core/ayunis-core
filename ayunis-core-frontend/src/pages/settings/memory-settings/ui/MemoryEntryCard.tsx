import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Button } from '@ayunis/ui/components/button';
import { Input } from '@ayunis/ui/components/input';
import { Textarea } from '@ayunis/ui/components/textarea';
import type { MemoryEntryResponseDto } from '@ayunis/api-client/schemas';
import { useConfirmation } from '@/widgets/confirmation-modal';

const MEMORY_CONTENT_MAX_LENGTH = 2000;
const MEMORY_DESCRIPTION_MAX_LENGTH = 150;

interface MemoryEntryCardProps {
  entry: MemoryEntryResponseDto;
  isSaving: boolean;
  onSave: (
    key: string,
    content: string,
    description?: string,
  ) => Promise<unknown>;
  onRemove: (key: string) => void;
}

export function MemoryEntryCard({
  entry,
  isSaving,
  onSave,
  onRemove,
}: Readonly<MemoryEntryCardProps>) {
  const { t, i18n } = useTranslation('settings');
  const { confirm } = useConfirmation();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(entry.content);
  const [descriptionDraft, setDescriptionDraft] = useState(
    entry.description ?? '',
  );
  const descriptionChanged =
    !entry.isReserved && descriptionDraft !== (entry.description ?? '');

  const title = entry.isReserved
    ? t(`memory.reserved.${entry.key}.title`, { defaultValue: entry.key })
    : entry.key;

  function startEditing() {
    setDraft(entry.content);
    setDescriptionDraft(entry.description ?? '');
    setIsEditing(true);
  }

  function confirmRemove() {
    const action = entry.isReserved ? 'clear' : 'delete';
    confirm({
      title: t(`memory.confirmRemove.${action}.title`, { name: title }),
      description: t(`memory.confirmRemove.${action}.body`),
      confirmText: t(`memory.confirmRemove.${action}.confirm`),
      cancelText: t('memory.cancel'),
      variant: 'destructive',
      onConfirm: () => onRemove(entry.key),
    });
  }

  async function save() {
    try {
      await onSave(
        entry.key,
        draft,
        entry.isReserved ? undefined : descriptionDraft,
      );
      setIsEditing(false);
    } catch {
      // The hook has shown the error; the draft stays open for a retry.
    }
  }

  return (
    <Card data-testid={`memory-entry-${entry.key}`}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {!entry.isReserved && !isEditing && entry.description && (
          <CardDescription data-testid="memory-entry-description">
            {entry.description}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {isEditing ? (
          <>
            {!entry.isReserved && (
              <Input
                data-testid="memory-entry-description-input"
                value={descriptionDraft}
                onChange={(event) => setDescriptionDraft(event.target.value)}
                placeholder={t('memory.descriptionPlaceholder')}
                aria-label={t('memory.descriptionLabel')}
                maxLength={MEMORY_DESCRIPTION_MAX_LENGTH}
                disabled={isSaving}
              />
            )}
            <Textarea
              data-testid="memory-entry-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t('memory.contentPlaceholder')}
              aria-label={t('memory.contentPlaceholder')}
              className="min-h-32 resize-y"
              maxLength={MEMORY_CONTENT_MAX_LENGTH}
              disabled={isSaving}
            />
            <div className="text-muted-foreground text-right text-sm">
              {draft.length} / {MEMORY_CONTENT_MAX_LENGTH}
            </div>
          </>
        ) : (
          <p
            className="text-sm whitespace-pre-wrap"
            data-testid="memory-entry-content"
          >
            {entry.content || (
              <span className="text-muted-foreground">
                {t('memory.emptyEntry')}
              </span>
            )}
          </p>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-sm">
            {entry.updatedAt
              ? t('memory.updatedAt', {
                  date: new Date(entry.updatedAt).toLocaleDateString(
                    i18n.language,
                  ),
                })
              : ''}
          </span>
          <div className="flex gap-2">
            {isEditing ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditing(false)}
                  disabled={isSaving}
                >
                  {t('memory.cancel')}
                </Button>
                <Button
                  data-testid="memory-entry-save"
                  size="sm"
                  onClick={() => void save()}
                  disabled={
                    isSaving || (draft === entry.content && !descriptionChanged)
                  }
                >
                  {t('memory.save')}
                </Button>
              </>
            ) : (
              <>
                {entry.content && (
                  <Button
                    data-testid="memory-entry-remove"
                    variant="ghost"
                    size="sm"
                    onClick={confirmRemove}
                    disabled={isSaving}
                  >
                    {entry.isReserved ? t('memory.clear') : t('memory.delete')}
                  </Button>
                )}
                <Button
                  data-testid="memory-entry-edit"
                  variant="outline"
                  size="sm"
                  onClick={startEditing}
                  disabled={isSaving}
                >
                  {t('memory.edit')}
                </Button>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
