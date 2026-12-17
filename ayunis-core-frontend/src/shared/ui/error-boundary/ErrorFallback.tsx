import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

interface Props {
  onReset: () => void;
}

export function ErrorFallback({ onReset }: Readonly<Props>) {
  const { t } = useTranslation('common');
  useDocumentTitle(t('error.title'));

  const handleReload = () => {
    window.location.reload();
  };

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-4 p-4"
      data-testid="error-fallback"
    >
      <div className="text-center">
        <h1 className="text-2xl font-semibold">{t('error.title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('error.description')}</p>
      </div>
      <div className="flex gap-2">
        <Button onClick={handleReload}>{t('error.reloadPage')}</Button>
        <Button variant="outline" onClick={onReset}>
          {t('error.tryAgain')}
        </Button>
      </div>
    </div>
  );
}
