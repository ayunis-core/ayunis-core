import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import { useImportExternalTraining } from '@/pages/admin-settings/academy-settings/api/useImportExternalTraining';
import type { TrainingImportSummary } from '@/pages/admin-settings/academy-settings/model/external-training-import';

export function ExternalTrainingImport() {
  const { t } = useTranslation('admin-settings-academy');
  const fileInput = useRef<HTMLInputElement>(null);
  const { importFile, isImporting, summary, clearSummary } =
    useImportExternalTraining();

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        data-testid="academy-training-import-file"
        onChange={(event) => {
          const file = event.currentTarget.files?.item(0);
          // Cleared so choosing the same file again starts another import.
          event.currentTarget.value = '';
          if (file) void importFile(file);
        }}
      />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="sm"
            variant="outline"
            onClick={() => fileInput.current?.click()}
            disabled={isImporting}
            data-testid="academy-training-import"
          >
            <Upload />
            {isImporting ? t('import.loading') : t('import.button')}
          </Button>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">{t('import.hint')}</TooltipContent>
      </Tooltip>
      <Dialog
        open={summary !== null}
        onOpenChange={(open) => !open && clearSummary()}
      >
        <DialogContent data-testid="academy-training-import-result">
          {summary && <ImportResult summary={summary} onClose={clearSummary} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

interface ImportResultProps {
  summary: TrainingImportSummary;
  onClose: () => void;
}

function ImportResult({ summary, onClose }: Readonly<ImportResultProps>) {
  const { t } = useTranslation('admin-settings-academy');
  const { imported, unchanged, skipped } = summary;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('import.result.title')}</DialogTitle>
        <DialogDescription data-testid="academy-training-import-counts">
          {t('import.result.counts', {
            imported,
            unchanged,
            skipped: skipped.length,
          })}
        </DialogDescription>
      </DialogHeader>
      {skipped.length > 0 && (
        <div className="grid gap-2">
          <span className="text-sm text-muted-foreground">
            {t('import.result.skipped')}
          </span>
          <ul className="max-h-[50vh] divide-y overflow-y-auto rounded-md border text-sm">
            {skipped.map(({ email, outcome }, index) => (
              <li
                // A file can name one email several times.
                key={`${index}-${email}`}
                className="grid gap-0.5 px-3 py-2"
                data-testid="academy-training-import-skipped"
              >
                <span className="break-all">
                  {email || t('import.result.noEmail')}
                </span>
                <span className="text-muted-foreground">
                  {t(`import.outcome.${outcome}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <DialogFooter>
        <Button type="button" onClick={onClose}>
          {t('import.result.close')}
        </Button>
      </DialogFooter>
    </>
  );
}
