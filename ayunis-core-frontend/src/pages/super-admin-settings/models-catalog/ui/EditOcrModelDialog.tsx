import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useUpdateOcrModel } from '@/pages/super-admin-settings/models-catalog/api/useUpdateOcrModel';
import type { OcrModelFormData } from '@/pages/super-admin-settings/models-catalog/model/types';
import type { OcrModelResponseDto } from '@ayunis/api-client';
import { OCR_MODEL_PROVIDERS } from '@/features/models';
import { ModelFormDialog } from './ModelFormDialog';

interface EditOcrModelDialogProps {
  model: OcrModelResponseDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditOcrModelDialog({
  model,
  open,
  onOpenChange,
}: Readonly<EditOcrModelDialogProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { updateOcrModel, isUpdating } = useUpdateOcrModel(() => {
    onOpenChange(false);
  });

  const form = useForm<OcrModelFormData>({
    defaultValues: {
      name: '',
      provider: 'mistral',
      displayName: '',
      isArchived: false,
    },
  });

  useEffect(() => {
    if (model && open) {
      form.reset({
        name: model.name,
        provider: model.provider,
        displayName: model.displayName,
        isArchived: model.isArchived,
      });
    }
  }, [model, open, form]);

  function handleSubmit(data: OcrModelFormData) {
    if (!model) return;
    updateOcrModel(model.id, data);
  }

  return (
    <ModelFormDialog
      title={t('models.catalog.dialog.editOcrTitle')}
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      onSubmit={handleSubmit}
      isSubmitting={isUpdating}
      mode="edit"
      providers={OCR_MODEL_PROVIDERS}
      namePlaceholder={t('models.catalog.dialog.ocrNamePlaceholder')}
      displayNamePlaceholder={t(
        'models.catalog.dialog.ocrDisplayNamePlaceholder',
      )}
      hasContent={!!model}
    />
  );
}
