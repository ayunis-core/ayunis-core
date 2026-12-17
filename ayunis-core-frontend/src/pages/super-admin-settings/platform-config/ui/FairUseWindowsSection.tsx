import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Alert, AlertDescription } from '@ayunis/ui/components/alert';
import { AlertCircle, Loader2 } from 'lucide-react';
import useFairUseWindows from '@/pages/super-admin-settings/platform-config/api/useFairUseWindows';
import FairUseWindowsForm from './FairUseWindowsForm';

export default function FairUseWindowsSection() {
  const { t } = useTranslation('super-admin-settings-platform-config');
  const { windows, isLoading, isError } = useFairUseWindows();

  return (
    <Card data-testid="fair-use-windows-section">
      <CardHeader>
        <CardTitle>{t('fairUseWindows.title')}</CardTitle>
        <CardDescription>{t('fairUseWindows.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {isError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{t('fairUseWindows.loadError')}</AlertDescription>
          </Alert>
        )}
        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('fairUseWindows.loading')}
          </div>
        )}
        {windows && <FairUseWindowsForm windows={windows} />}
      </CardContent>
    </Card>
  );
}
