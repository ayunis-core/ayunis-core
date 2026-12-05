import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UsageOverview } from './UsageOverview';
import type { UsageOverviewHooks } from '@/widgets/usage-overview/model/types';

vi.mock('@/widgets/usage-stats-cards', () => ({
  UsageStatsCardsWidget: () => <div data-testid="aggregate-stats" />,
}));
vi.mock('@/widgets/category-usage-chart', () => ({
  CategoryUsageWidget: () => null,
}));
vi.mock('@/widgets/month-picker', () => ({ MonthPicker: () => null }));
vi.mock('./CreditBudgetCard', () => ({ CreditBudgetCard: () => null }));
vi.mock('./UserUsageSection', () => ({
  UserUsageSection: ({ useUserUsage }: { useUserUsage: () => unknown }) => {
    useUserUsage();
    return <div data-testid="individual-usage" />;
  },
}));
vi.mock('./ApiKeyUsageSection', () => ({
  ApiKeyUsageSection: () => <div data-testid="api-key-usage" />,
}));
afterEach(cleanup);
const query = () => ({ data: undefined, isLoading: false });
const useUserUsage = vi.fn(query);
const hooks = {
  useCreditUsage: query,
  useUsageStats: query,
  useCategoryUsage: query,
  useUserUsage,
  useApiKeyUsage: query,
} as unknown as UsageOverviewHooks;

describe('UsageOverview individual usage visibility', () => {
  it('removes the section and its request entirely while preserving aggregate stats', () => {
    useUserUsage.mockClear();
    render(<UsageOverview hooks={hooks} showIndividualUsage={false} />);
    expect(screen.queryByTestId('individual-usage')).toBeNull();
    expect(useUserUsage).not.toHaveBeenCalled();
    expect(screen.getByTestId('aggregate-stats')).toBeTruthy();
    expect(screen.getByTestId('api-key-usage')).toBeTruthy();
  });
  it('keeps individual usage visible by default for super-admin views', () => {
    render(<UsageOverview hooks={hooks} />);
    expect(screen.getByTestId('individual-usage')).toBeTruthy();
  });
});
