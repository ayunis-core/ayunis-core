import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ayunis/ui/components/select';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import { useSetOrgCreditRate } from '@/pages/super-admin-settings/org/api/useSetOrgCreditRate';
import { useSuperAdminOrgCreditRate } from '@/pages/super-admin-settings/org/api/useSuperAdminOrgCreditRate';

// Radix Select reserves the empty string, so "None" needs its own value.
const NONE = 'none';

export default function CreditRateSection({
  orgId,
}: Readonly<{ orgId: string }>) {
  const { t, i18n } = useTranslation('super-admin-settings-org');
  const { creditRate, creditRates, isLoading, isError } =
    useSuperAdminOrgCreditRate(orgId);
  const { setCreditRate, isSetting } = useSetOrgCreditRate(orgId);
  const formatValue = (value: number) =>
    new Intl.NumberFormat(i18n.language).format(value);

  function renderContent() {
    if (isLoading) {
      return <Skeleton className="h-9 w-full" />;
    }
    if (isError) {
      return (
        <p role="alert" className="text-destructive text-sm">
          {t('creditRate.loadError')}
        </p>
      );
    }
    return (
      <Select
        value={creditRate?.id ?? NONE}
        onValueChange={(value) => setCreditRate(value === NONE ? null : value)}
        disabled={isSetting}
      >
        <SelectTrigger
          aria-label={t('creditRate.title')}
          data-testid="org-credit-rate-select"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE} data-testid="org-credit-rate-option-none">
            {t('creditRate.none')}
          </SelectItem>
          {creditRates.map((option) => (
            <SelectItem
              key={option.id}
              value={option.id}
              data-testid="org-credit-rate-option"
            >
              {t('creditRate.option', {
                name: option.name,
                value: formatValue(option.creditsPerEuro),
              })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <Card data-testid="org-credit-rate-section">
      <CardHeader>
        <CardTitle>{t('creditRate.title')}</CardTitle>
        <CardDescription>{t('creditRate.description')}</CardDescription>
      </CardHeader>
      <CardContent>{renderContent()}</CardContent>
    </Card>
  );
}
