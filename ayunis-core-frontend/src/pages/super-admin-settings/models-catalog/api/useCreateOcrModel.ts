import { useQueryClient } from '@tanstack/react-query';
import { showSuccess, showError } from '@/shared/lib/toast';
import {
  useSuperAdminOcrCatalogModelsControllerCreateOcrModel,
  getSuperAdminCatalogModelsControllerGetAllCatalogModelsQueryKey,
  type CreateOcrModelRequestDto,
} from '@ayunis/api-client';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import extractErrorData from '@/shared/api/extract-error-data';
import { resolveModelErrorToastKey } from '@/pages/super-admin-settings/models-catalog/lib/resolveModelErrorToastKey';

export function useCreateOcrModel(onSuccess?: () => void) {
  const { t } = useTranslation('super-admin-settings-org');
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useSuperAdminOcrCatalogModelsControllerCreateOcrModel({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey:
            getSuperAdminCatalogModelsControllerGetAllCatalogModelsQueryKey(),
        });
        showSuccess(t('models.createSuccess'));
        onSuccess?.();
      },
      onError: (error: unknown) => {
        console.error('Create OCR model failed:', error);
        try {
          const { code } = extractErrorData(error);
          showError(t(resolveModelErrorToastKey(code, 'models.createError')));
        } catch {
          showError(t('models.createError'));
        }
      },
      onSettled: async () => {
        await router.invalidate();
      },
    },
  });

  function createOcrModel(data: CreateOcrModelRequestDto) {
    mutation.mutate({ data });
  }

  return {
    createOcrModel,
    isCreating: mutation.isPending,
  };
}
