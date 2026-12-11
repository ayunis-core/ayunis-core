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
import useConsumptionPrices from '@/pages/super-admin-settings/platform-config/api/useConsumptionPrices';
import ConsumptionPricesForm from './ConsumptionPricesForm';

export default function ConsumptionPricesSection() {
  const { t } = useTranslation('super-admin-settings-platform-config');
  const { prices, isLoading, isError } = useConsumptionPrices();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('consumptionPrices.title')}</CardTitle>
        <CardDescription>{t('consumptionPrices.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {isError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {t('consumptionPrices.loadError')}
            </AlertDescription>
          </Alert>
        )}
        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('consumptionPrices.loading')}
          </div>
        )}
        {prices && <ConsumptionPricesForm prices={prices} />}
      </CardContent>
    </Card>
  );
}
