import { useTranslation } from 'react-i18next';
import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@ayunis/ui/components/chart';
import { sampleSeries } from '@/pages/admin-settings/chatbots-settings/model/usage';

const series = ['answered', 'misses'] as const;

export function BotUsageChart({
  botId,
  month,
}: Readonly<{ botId: string; month: boolean }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const config: ChartConfig = {
    answered: { label: t('stats.answered'), color: 'var(--chart-1)' },
    misses: { label: t('stats.misses'), color: 'var(--chart-2)' },
  };
  const formatDay = (value: unknown) =>
    new Date(String(value)).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  return (
    <ChartContainer
      config={config}
      className="aspect-[2.4/1] w-full"
      data-testid="bot-usage-chart"
    >
      <AreaChart data={sampleSeries(botId, month, new Date())}>
        <defs>
          {series.map((key) => (
            <linearGradient
              key={key}
              id={`bot-usage-${key}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="5%"
                stopColor={`var(--color-${key})`}
                stopOpacity={0.8}
              />
              <stop
                offset="95%"
                stopColor={`var(--color-${key})`}
                stopOpacity={0.1}
              />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
          tickFormatter={formatDay}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent labelFormatter={formatDay} indicator="dot" />
          }
        />
        {series.map((key) => (
          <Area
            key={key}
            dataKey={key}
            type="natural"
            fill={`url(#bot-usage-${key})`}
            stroke={`var(--color-${key})`}
            connectNulls
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        ))}
        <ChartLegend content={<ChartLegendContent />} />
      </AreaChart>
    </ChartContainer>
  );
}
