import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';

export function CategoryUsageCard({
  children,
}: Readonly<{ children: ReactNode }>) {
  const { t } = useTranslation('admin-settings-usage');

  return (
    <Card data-testid="usage-categories">
      <CardHeader>
        <CardTitle>{t('charts.categoryConsumption.title')}</CardTitle>
        <CardDescription>
          {t('charts.categoryConsumption.description')}
        </CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
