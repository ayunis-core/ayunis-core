import { useWatch, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@ayunis/ui/components/item';
import { KnowledgeBaseListItem } from '@/shared/ui/knowledge-base-list-item';
import { KnowledgeBaseCreateDialog } from '@/widgets/resource-create-dialog';
import { KnowledgeBaseActivationToggle } from '@/widgets/knowledge-base-activation-toggle';
import { KnowledgeBasePropertiesCard } from '@/widgets/resource-properties-card';
import { KnowledgeBaseDocumentsCard } from '@/widgets/knowledge-base-documents-card';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import {
  asDocument,
  localDocument,
} from '@/pages/admin-settings/chatbots-settings/model/resources';
import { DeleteResource, ResourceBack, ResourceEmpty } from './BotResources';
import { useResourceList } from '@/pages/admin-settings/chatbots-settings/model/useResourceList';

export function BotKnowledgeTab() {
  const { t } = useTranslation('workspace');
  const { control, getValues, setValue } = useFormContext<BotSettings>();
  const collections = useWatch({ control, name: 'collections' });
  const { selected, open, add, update, remove } = useResourceList(
    collections,
    (items) => setValue('collections', items, { shouldDirty: true }),
  );
  if (selected) {
    const index = collections.findIndex((c) => c.id === selected.id);
    const path = `collections.${index}.documents` as const;
    return (
      <section className="space-y-4">
        <ResourceBack tab="knowledge" onBack={() => open(undefined)} />
        <KnowledgeBasePropertiesCard
          key={JSON.stringify([
            selected.id,
            selected.name,
            selected.description,
          ])}
          knowledgeBase={{
            name: selected.name,
            description: selected.description,
          }}
          onUpdate={(data) => Promise.resolve(update(selected.id, data))}
        />
        <KnowledgeBaseDocumentsCard
          controller={{
            documents: selected.documents.map(asDocument),
            isLoading: false,
            isUploading: false,
            isRemoving: false,
            isRemovingFailed: false,
            uploadDocument: (file) =>
              setValue(path, [...getValues(path), localDocument(file.name)], {
                shouldDirty: true,
              }),
            removeDocument: (id) =>
              setValue(
                path,
                getValues(path).filter((doc) => doc.id !== id),
                { shouldDirty: true },
              ),
            removeFailedDocuments: () => undefined,
          }}
        />
      </section>
    );
  }
  return (
    <section className="space-y-3">
      <div className="flex justify-end">
        <KnowledgeBaseCreateDialog
          buttonText={t('context.knowledge.create')}
          buttonTestId="bot-knowledge-create"
          onCreate={({ name, description }) =>
            Promise.resolve(
              add({
                id: crypto.randomUUID(),
                name,
                description: description ?? '',
                active: true,
                documents: [],
              }),
            )
          }
        />
      </div>
      {!collections.length && <ResourceEmpty tab="knowledge" />}
      <ItemGroup className="gap-2">
        {collections.map((collection) => (
          <KnowledgeBaseListItem
            key={collection.id}
            title={collection.name}
            description={collection.description}
            onClick={() => open(collection.id)}
            actions={
              <>
                <KnowledgeBaseActivationToggle
                  knowledgeBaseId={collection.id}
                  isActive={collection.active}
                  testId={`bot-knowledge-active-${collection.id}`}
                  onToggle={(active) => update(collection.id, { active })}
                />
                <DeleteResource
                  tab="knowledge"
                  name={collection.name}
                  onDelete={() => remove(collection.id)}
                />
              </>
            }
          />
        ))}
      </ItemGroup>
    </section>
  );
}
