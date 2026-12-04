import { useState } from 'react';
import { getMonthDateRange } from '@/shared/lib/getMonthDateRange';
import { UsageStatsCardsWidget } from '@/widgets/usage-stats-cards';
import { CategoryUsageWidget } from '@/widgets/category-usage-chart';
import { MonthPicker } from '@/widgets/month-picker';
import { CreditBudgetCard } from './CreditBudgetCard';
import { ModelBreakdowns } from './ModelBreakdowns';
import { UserUsageSection } from './UserUsageSection';
import { ApiKeyUsageSection } from './ApiKeyUsageSection';
import type { UsageOverviewHooks } from '@/widgets/usage-overview/model/types';

interface UsageOverviewProps {
  hooks: UsageOverviewHooks;
  showIndividualUsage?: boolean;
}

/**
 * Consolidated, credit-centric usage view shared by the org-admin (own org)
 * and super-admin (specific org) surfaces. The month picker drives the stats,
 * charts, and per-user table; the credit budget card reflects the current
 * month only. Data access is injected via `hooks` so each surface calls its
 * own generated endpoints.
 */
export function UsageOverview({
  hooks,
  showIndividualUsage = true,
}: Readonly<UsageOverviewProps>) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const { startDate, endDate } = getMonthDateRange(year, month);
  const startIso = startDate.toISOString();
  const endIso = endDate.toISOString();

  const handleMonthChange = (newYear: number, newMonth: number) => {
    setYear(newYear);
    setMonth(newMonth);
  };

  const creditUsage = hooks.useCreditUsage();
  const { data: stats, isLoading: statsLoading } = hooks.useUsageStats({
    startDate: startIso,
    endDate: endIso,
  });
  const {
    data: categoryUsage,
    isLoading: categoryLoading,
    error: categoryError,
  } = hooks.useCategoryUsage({ startDate: startIso, endDate: endIso });

  return (
    <div className="space-y-8">
      <CreditBudgetCard creditUsage={creditUsage} />

      <MonthPicker
        year={year}
        month={month}
        onMonthChange={handleMonthChange}
      />

      <UsageStatsCardsWidget stats={stats} isLoading={statsLoading} />

      <CategoryUsageWidget
        data={categoryUsage}
        isLoading={categoryLoading}
        error={categoryError}
      />

      {hooks.modelBreakdowns && (
        <ModelBreakdowns
          hooks={hooks.modelBreakdowns}
          startDate={startIso}
          endDate={endIso}
        />
      )}

      {showIndividualUsage && (
        <UserUsageSection
          key={`${year}-${month}`}
          useUserUsage={hooks.useUserUsage}
          startDate={startIso}
          endDate={endIso}
        />
      )}

      <ApiKeyUsageSection
        useApiKeyUsage={hooks.useApiKeyUsage}
        startDate={startIso}
        endDate={endIso}
      />
    </div>
  );
}
