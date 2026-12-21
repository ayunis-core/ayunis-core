import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  CreditRateOrgResponseDto,
  CreditRateOverviewResponseDto,
} from '@ayunis/api-client';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import SuperAdminSettingsLayout from '@/pages/super-admin-settings/super-admin-settings-layout';

interface CreditRatePageProps {
  creditRate: CreditRateOverviewResponseDto;
  orgs: CreditRateOrgResponseDto[];
  currentPage: number;
  totalPages: number;
}

export default function CreditRatePage({
  creditRate,
  orgs,
  currentPage,
  totalPages,
}: Readonly<CreditRatePageProps>) {
  const paginationLabels = usePaginationLabels();
  const { t, i18n } = useTranslation('super-admin-settings-credit-rates');

  return (
    <SuperAdminSettingsLayout
      breadcrumbs={[
        {
          label: t('page.title'),
          href: '/super-admin-settings/credit-rates',
        },
        { label: creditRate.name },
      ]}
    >
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t('detail.orgsTitle')}</CardTitle>
            <CardDescription>
              {t('item.creditsPerEuro', {
                value: new Intl.NumberFormat(i18n.language).format(
                  creditRate.creditsPerEuro,
                ),
              })}
              {' · '}
              {t('item.orgCount', { count: creditRate.orgCount })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {orgs.length === 0 ? (
              <p
                className="py-10 text-center text-sm text-muted-foreground"
                data-testid="credit-rate-orgs-empty"
              >
                {t('detail.empty')}
              </p>
            ) : (
              <ItemGroup>
                {orgs.map((org, index) => (
                  <Fragment key={org.id}>
                    <Item asChild data-testid="credit-rate-org">
                      <Link
                        to="/super-admin-settings/orgs/$id"
                        params={{ id: org.id }}
                      >
                        <ItemContent>
                          <ItemTitle>{org.name}</ItemTitle>
                        </ItemContent>
                        <ItemActions>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </ItemActions>
                      </Link>
                    </Item>
                    {index < orgs.length - 1 && <ItemSeparator />}
                  </Fragment>
                ))}
              </ItemGroup>
            )}
          </CardContent>
        </Card>
        <PaginationControls
          className="mt-6"
          currentPage={currentPage}
          totalPages={totalPages}
          labels={paginationLabels}
          renderLink={(page, children) => (
            <Link
              to="/super-admin-settings/credit-rates/$id"
              params={{ id: creditRate.id }}
              search={{ page }}
            >
              {children}
            </Link>
          )}
        />
      </div>
    </SuperAdminSettingsLayout>
  );
}
