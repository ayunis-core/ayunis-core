import { useState } from 'react';
import {
  getAcademyAccessControllerListOrgCertificatesQueryKey,
  useOrgExternalTrainingImportControllerImportExternalTraining,
} from '@ayunis/api-client/endpoints';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError } from '@/shared/lib/toast';
import {
  parseTrainingImportCsv,
  summarizeTrainingImport,
} from '@/pages/admin-settings/academy-settings/model/external-training-import';
import type { TrainingImportSummary } from '@/pages/admin-settings/academy-settings/model/external-training-import';

function importErrorKey(error: unknown): string {
  try {
    const { code } = extractErrorData(error);
    return code === 'VALIDATION_ERROR'
      ? 'import.error.invalidFile'
      : 'import.error.generic';
  } catch {
    return 'import.error.generic';
  }
}

/**
 * Sends a CSV file's rows to the import and keeps the per-row result for the
 * admin to read. A file whose shape is wrong is refused before anything is sent.
 */
export function useImportExternalTraining() {
  const { t } = useTranslation('admin-settings-academy');
  const queryClient = useQueryClient();
  const router = useRouter();
  const [summary, setSummary] = useState<TrainingImportSummary | null>(null);

  const mutation = useOrgExternalTrainingImportControllerImportExternalTraining(
    {
      mutation: {
        onSuccess: ({ results }) =>
          setSummary(summarizeTrainingImport(results)),
        onError: (error: unknown) => showError(t(importErrorKey(error))),
        // A request that failed on our side may still have been applied.
        onSettled: () => {
          void queryClient.invalidateQueries({
            queryKey: getAcademyAccessControllerListOrgCertificatesQueryKey(),
          });
          void router.invalidate();
        },
      },
    },
  );

  async function importFile(file: File) {
    const parsed = parseTrainingImportCsv(await file.text());
    if ('problem' in parsed) {
      showError(t(`import.error.${parsed.problem}`));
      return;
    }
    mutation.mutate({ data: { rows: parsed.rows } });
  }

  return {
    importFile,
    isImporting: mutation.isPending,
    summary,
    clearSummary: () => setSummary(null),
  };
}
