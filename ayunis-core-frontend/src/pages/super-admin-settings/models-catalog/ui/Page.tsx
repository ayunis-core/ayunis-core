import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import SuperAdminSettingsLayout from '@/pages/super-admin-settings/super-admin-settings-layout';
import ModelsCatalogList from './ModelsCatalogList';
import { ModelsCatalogTabs } from './ModelsCatalogTabs';
import { CreateLanguageModelDialog } from './CreateLanguageModelDialog';
import { EditLanguageModelDialog } from './EditLanguageModelDialog';
import { CreateEmbeddingModelDialog } from './CreateEmbeddingModelDialog';
import { EditEmbeddingModelDialog } from './EditEmbeddingModelDialog';
import { CreateImageGenerationModelDialog } from './CreateImageGenerationModelDialog';
import { EditImageGenerationModelDialog } from './EditImageGenerationModelDialog';
import { CreateOcrModelDialog } from './CreateOcrModelDialog';
import { EditOcrModelDialog } from './EditOcrModelDialog';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import type {
  SuperAdminCatalogModelsControllerGetAllCatalogModels200Item,
  LanguageModelResponseDto,
  EmbeddingModelResponseDto,
  ImageGenerationModelResponseDto,
  OcrModelResponseDto,
} from '@ayunis/api-client';
import { useDeleteModel } from '@/pages/super-admin-settings/models-catalog/api/useDeleteModel';
import { useConfirmation } from '@/widgets/confirmation-modal';
import { isLanguageModel } from '@/features/models';
import { ModeModelList } from './ModeModelList';
import { MODEL_MODES } from '@ayunis/chat/model-presentation';

export default function ModelsCatalogPage({
  models,
}: Readonly<{
  models: SuperAdminCatalogModelsControllerGetAllCatalogModels200Item[];
}>) {
  const { t: tLayout } = useTranslation('super-admin-settings-layout');
  const { t } = useTranslation('super-admin-settings-org');
  const [createLanguageDialogOpen, setCreateLanguageDialogOpen] =
    useState(false);
  const [createEmbeddingDialogOpen, setCreateEmbeddingDialogOpen] =
    useState(false);
  const [createImageGenerationDialogOpen, setCreateImageGenerationDialogOpen] =
    useState(false);
  const [createOcrDialogOpen, setCreateOcrDialogOpen] = useState(false);
  const [editLanguageModel, setEditLanguageModel] =
    useState<LanguageModelResponseDto | null>(null);
  const [editEmbeddingModel, setEditEmbeddingModel] =
    useState<EmbeddingModelResponseDto | null>(null);
  const [editImageGenerationModel, setEditImageGenerationModel] =
    useState<ImageGenerationModelResponseDto | null>(null);
  const [editOcrModel, setEditOcrModel] = useState<OcrModelResponseDto | null>(
    null,
  );
  const { deleteModel, isDeleting } = useDeleteModel();
  const { confirm } = useConfirmation();

  const activeModels = models.filter((m) => !m.isArchived);
  const archivedModels = models.filter((m) => m.isArchived);

  function handleDeleteModel(
    model: SuperAdminCatalogModelsControllerGetAllCatalogModels200Item,
  ) {
    confirm({
      title: t('models.catalog.deleteModel.title'),
      description: t('models.catalog.deleteModel.description', {
        displayName: model.displayName,
      }),
      confirmText: t('models.catalog.deleteModel.confirmText'),
      cancelText: t('models.catalog.deleteModel.cancelText'),
      variant: 'destructive',
      onConfirm: () => {
        deleteModel(model.id);
      },
    });
  }

  return (
    <SuperAdminSettingsLayout
      pageTitle={tLayout('layout.modelsCatalog')}
      action={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm">{t('models.catalog.createButton')}</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setCreateLanguageDialogOpen(true)}>
              {t('models.catalog.createLanguageModel')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setCreateEmbeddingDialogOpen(true)}
            >
              {t('models.catalog.createEmbeddingModel')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setCreateImageGenerationDialogOpen(true)}
            >
              {t('models.catalog.createImageGenerationModel')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setCreateOcrDialogOpen(true)}>
              {t('models.catalog.createOcrModel')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      <ModelsCatalogTabs
        activeCount={activeModels.length}
        archivedCount={archivedModels.length}
        renderActiveContent={() => (
          <div className="space-y-6">
            {MODEL_MODES.map((mode) => (
              <ModeModelList
                key={mode}
                mode={mode}
                languageModels={activeModels.filter(isLanguageModel)}
              />
            ))}
            <ModelsCatalogList
              models={activeModels}
              onEditLanguageModel={setEditLanguageModel}
              onEditEmbeddingModel={setEditEmbeddingModel}
              onEditImageGenerationModel={setEditImageGenerationModel}
              onEditOcrModel={setEditOcrModel}
              onDeleteModel={handleDeleteModel}
              isDeleting={isDeleting}
            />
          </div>
        )}
        renderArchivedContent={() => (
          <ModelsCatalogList
            models={archivedModels}
            onEditLanguageModel={setEditLanguageModel}
            onEditEmbeddingModel={setEditEmbeddingModel}
            onEditImageGenerationModel={setEditImageGenerationModel}
            onEditOcrModel={setEditOcrModel}
            onDeleteModel={handleDeleteModel}
            isDeleting={isDeleting}
            isArchivedView
          />
        )}
      />

      {/* Dialogs */}
      <CreateLanguageModelDialog
        open={createLanguageDialogOpen}
        onOpenChange={setCreateLanguageDialogOpen}
      />
      <CreateEmbeddingModelDialog
        open={createEmbeddingDialogOpen}
        onOpenChange={setCreateEmbeddingDialogOpen}
      />
      <CreateImageGenerationModelDialog
        open={createImageGenerationDialogOpen}
        onOpenChange={setCreateImageGenerationDialogOpen}
      />
      <CreateOcrModelDialog
        open={createOcrDialogOpen}
        onOpenChange={setCreateOcrDialogOpen}
      />
      <EditLanguageModelDialog
        model={editLanguageModel}
        open={!!editLanguageModel}
        onOpenChange={(open) => !open && setEditLanguageModel(null)}
      />
      <EditEmbeddingModelDialog
        model={editEmbeddingModel}
        open={!!editEmbeddingModel}
        onOpenChange={(open) => !open && setEditEmbeddingModel(null)}
      />
      <EditImageGenerationModelDialog
        model={editImageGenerationModel}
        open={!!editImageGenerationModel}
        onOpenChange={(open) => !open && setEditImageGenerationModel(null)}
      />
      <EditOcrModelDialog
        model={editOcrModel}
        open={!!editOcrModel}
        onOpenChange={(open) => !open && setEditOcrModel(null)}
      />
    </SuperAdminSettingsLayout>
  );
}
