import type { ComponentType, ReactNode } from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
} from '@ayunis/ui/components/card';
import { cn } from '@ayunis/ui/lib/cn';

type Trend = 'up' | 'down' | 'flat';
type Tone = 'positive' | 'negative' | 'neutral';

export interface KpiCardProps {
  readonly title: ReactNode;
  readonly value: ReactNode;
  readonly change?: ReactNode;
  readonly trend?: Trend;
  /** Whether the change is good news; a rise in waiting time is not. */
  readonly tone?: Tone;
  readonly description?: ReactNode;
  readonly icon?: ComponentType<{ className?: string }>;
  readonly className?: string;
}

const TREND_ICONS = { up: TrendingUp, down: TrendingDown, flat: Minus };

const DEFAULT_TONES: Record<Trend, Tone> = {
  up: 'positive',
  down: 'negative',
  flat: 'neutral',
};

const TONE_CLASSES: Record<Tone, string> = {
  positive: 'text-green-600 dark:text-green-400',
  negative: 'text-destructive-foreground',
  neutral: 'text-muted-foreground',
};

function KpiChange({
  change,
  trend,
  tone,
}: {
  readonly change: ReactNode;
  readonly trend: Trend;
  readonly tone: Tone;
}) {
  const Icon = TREND_ICONS[trend];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-sm font-medium',
        TONE_CLASSES[tone],
      )}
    >
      <Icon className="size-4" />
      {change}
    </span>
  );
}

export function KpiCard({
  title,
  value,
  change,
  trend = 'flat',
  tone,
  description,
  icon: Icon,
  className,
}: KpiCardProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        {Icon && (
          <CardAction>
            <Icon className="size-4 text-muted-foreground" />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-1">
        <div className="text-2xl font-semibold tracking-[-0.015em] tabular-nums">
          {value}
        </div>
        {(change !== undefined || description !== undefined) && (
          <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {change !== undefined && (
              <KpiChange
                change={change}
                trend={trend}
                tone={tone ?? DEFAULT_TONES[trend]}
              />
            )}
            {description}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
