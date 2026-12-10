import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useCreateOcrModel } from '@/pages/super-admin-settings/models-catalog/api/useCreateOcrModel';
import type { OcrModelFormData } from '@/pages/super-admin-settings/models-catalog/model/types';
import { OCR_MODEL_PROVIDERS } from '@/features/models';
import { ModelFormDialog } from './ModelFormDialog';

interface CreateOcrModelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateOcrModelDialog({
  open,
  onOpenChange,
}: Readonly<CreateOcrModelDialogProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const form = useForm<OcrModelFormData>({
    defaultValues: {
      name: '',
      provider: 'mistral',
      displayName: '',
      isArchived: false,
    },
  });

  const { createOcrModel, isCreating } = useCreateOcrModel(() => {
    onOpenChange(false);
    form.reset();
  });

  return (
    <ModelFormDialog
      title={t('models.catalog.dialog.createOcrTitle')}
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      onSubmit={createOcrModel}
      isSubmitting={isCreating}
      mode="create"
      providers={OCR_MODEL_PROVIDERS}
      namePlaceholder={t('models.catalog.dialog.ocrNamePlaceholder')}
      displayNamePlaceholder={t(
        'models.catalog.dialog.ocrDisplayNamePlaceholder',
      )}
    />
  );
}
