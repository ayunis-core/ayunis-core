import { useQueryClient } from '@tanstack/react-query';
import { showSuccess, showError } from '@/shared/lib/toast';
import {
  useSuperAdminOcrCatalogModelsControllerUpdateOcrModel,
  getSuperAdminCatalogModelsControllerGetAllCatalogModelsQueryKey,
  type UpdateOcrModelRequestDto,
} from '@ayunis/api-client';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import extractErrorData from '@/shared/api/extract-error-data';
import { resolveModelErrorToastKey } from '@/pages/super-admin-settings/models-catalog/lib/resolveModelErrorToastKey';

export function useUpdateOcrModel(onSuccess?: () => void) {
  const { t } = useTranslation('super-admin-settings-org');
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useSuperAdminOcrCatalogModelsControllerUpdateOcrModel({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey:
            getSuperAdminCatalogModelsControllerGetAllCatalogModelsQueryKey(),
        });
        showSuccess(t('models.updateSuccess'));
        onSuccess?.();
      },
      onError: (error: unknown) => {
        console.error('Update OCR model failed:', error);
        try {
          const { code } = extractErrorData(error);
          showError(t(resolveModelErrorToastKey(code, 'models.updateError')));
        } catch {
          showError(t('models.updateError'));
        }
      },
      onSettled: async () => {
        await router.invalidate();
      },
    },
  });

  function updateOcrModel(id: string, data: UpdateOcrModelRequestDto) {
    mutation.mutate({ id, data });
  }

  return {
    updateOcrModel,
    isUpdating: mutation.isPending,
  };
}
