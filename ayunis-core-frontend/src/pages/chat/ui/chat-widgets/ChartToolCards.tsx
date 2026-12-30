import { useTranslation } from 'react-i18next';
import { BarChartCard, LineChartCard, PieChartCard } from '@ayunis/chat/charts';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import {
  chartText,
  pieSlices,
  seriesChartData,
} from '@/pages/chat/lib/chart-params';
import { resolvePiiTokens, usePiiMasks } from '@/widgets/markdown';

interface ChartToolCardProps {
  readonly content: ToolUseMessageContent;
  readonly isStreaming: boolean;
}

export function BarChartToolCard(props: ChartToolCardProps) {
  return <SeriesChartToolCard {...props} Chart={BarChartCard} />;
}

export function LineChartToolCard(props: ChartToolCardProps) {
  return <SeriesChartToolCard {...props} Chart={LineChartCard} />;
}

function SeriesChartToolCard({
  content,
  isStreaming,
  Chart,
}: ChartToolCardProps & {
  readonly Chart: typeof BarChartCard | typeof LineChartCard;
}) {
  const resolve = useResolvePii();
  const { categories, series } = seriesChartData(content.params, resolve);
  if (categories.length === 0 || series.length === 0) {
    return <NoChart isStreaming={isStreaming} />;
  }
  return (
    <Chart
      key={content.id}
      {...frameProps(content.params, resolve)}
      categories={categories}
      series={series}
    />
  );
}

export function PieChartToolCard({ content, isStreaming }: ChartToolCardProps) {
  const resolve = useResolvePii();
  const slices = pieSlices(content.params, resolve);
  if (slices.length === 0) return <NoChart isStreaming={isStreaming} />;
  return (
    <PieChartCard
      key={content.id}
      {...frameProps(content.params, resolve)}
      slices={slices}
    />
  );
}

function useResolvePii() {
  const masks = usePiiMasks();
  return (text: string) => resolvePiiTokens(text, masks);
}

function frameProps(params: unknown, resolve: (text: string) => string) {
  const { title, insight } = chartText(params, resolve);
  return {
    title,
    plainTitle: title,
    footer: insight && (
      <p className="text-sm text-muted-foreground">{insight}</p>
    ),
  };
}

function NoChart({ isStreaming }: Readonly<{ isStreaming: boolean }>) {
  const { t } = useTranslation('chat');
  return isStreaming ? (
    <div className="my-2 h-64 w-full animate-pulse rounded-lg bg-muted" />
  ) : (
    <div className="my-2 w-full p-4 text-sm text-muted-foreground">
      {t('chat.charts.emptyState')}
    </div>
  );
}
