import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { useWordApply } from '@/features/word-document/tools/document-apply/use-word-apply';

export function WordApplyControls(
  props: Readonly<Parameters<typeof useWordApply>[0]>,
) {
  const { t } = useTranslation('word');
  const { phase, prepare, confirm, cancel } = useWordApply(props);

  if (phase === 'confirming') {
    return (
      <div
        className="mt-3 space-y-2 border-t pt-3"
        role="group"
        aria-label={t('apply.confirmation')}
      >
        <p className="text-sm">{t('apply.confirmation')}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void confirm()}>
            {t('apply.confirm')}
          </Button>
          <Button size="sm" variant="outline" onClick={cancel}>
            {t('apply.cancel')}
          </Button>
        </div>
      </div>
    );
  }

  const busy = phase === 'preparing' || phase === 'applying';
  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      {phase !== 'idle' && (
        <p className="text-sm" role="status">
          {t(`apply.${phase}`)}
        </p>
      )}
      {phase !== 'applied' && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void prepare()}
        >
          {t('apply.insert')}
        </Button>
      )}
    </div>
  );
}
