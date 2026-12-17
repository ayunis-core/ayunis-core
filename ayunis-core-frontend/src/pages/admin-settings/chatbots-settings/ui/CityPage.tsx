import type { ReactNode } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { usePreviewPlacement } from '@/pages/admin-settings/chatbots-settings/model/preview-placement';
import { Lock } from 'lucide-react';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import { cn } from '@ayunis/ui/lib/cn';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import town from './stadtansicht.avif';

export function CityPage({ children }: Readonly<{ children: ReactNode }>) {
  const { control } = useFormContext<BotSettings>();
  const [website, side] = useWatch({
    control,
    name: ['website', 'design.side'],
  });
  const placement = usePreviewPlacement();
  const inline = placement === 'inline';
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <div
        className="flex items-center gap-2 border-b bg-muted px-4 py-2 text-xs text-muted-foreground"
        aria-hidden="true"
      >
        <Lock className="size-3 shrink-0" />
        <span className="truncate">
          {website.trim().replace(/^https:\/\//, '') || 'www.musterstadt.de'}
        </span>
      </div>
      <div className="relative @container min-h-0 flex-1">
        <div
          className="absolute inset-0 overflow-y-auto"
          data-testid="citizen-page"
        >
          <div className="mx-auto max-w-4xl space-y-10 px-5 py-5 pb-28 @2xl:px-10 @2xl:py-8">
            <div className="space-y-6">
              <SiteHeader />
              <Hero />
            </div>
            <Blocks count={3} />
            {inline && (
              <section className="mx-auto max-w-2xl">{children}</section>
            )}
            <Lines />
            <Blocks count={2} />
            <Lines />
          </div>
        </div>
        {!inline && (
          <div
            className={cn(
              'absolute inset-x-3 bottom-3 mx-auto @2xl:inset-x-6 @2xl:bottom-6',
              placement === 'island' ? 'max-w-md' : 'max-w-sm',
              placement === 'bubble' && (side === 'right' ? 'mr-0' : 'ml-0'),
            )}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

function SiteHeader() {
  return (
    <div className="flex items-center justify-between" aria-hidden="true">
      <div className="flex items-center gap-2">
        <Skeleton className="size-6 animate-none rounded-full" />
        <Skeleton className="h-2.5 w-24 animate-none" />
      </div>
      <div className="hidden gap-5 @lg:flex">
        <Skeleton className="h-2 w-14 animate-none" />
        <Skeleton className="h-2 w-20 animate-none" />
        <Skeleton className="h-2 w-12 animate-none" />
      </div>
    </div>
  );
}

function Hero() {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <div
      className="grid items-center gap-6 @2xl:grid-cols-2"
      aria-hidden="true"
    >
      <div className="space-y-4">
        <h2 className="text-2xl leading-tight font-semibold @2xl:text-3xl">
          {t('siteTitle')}
        </h2>
        <div className="space-y-2">
          <Skeleton className="h-2.5 w-5/6 animate-none" />
          <Skeleton className="h-2.5 w-3/5 animate-none" />
        </div>
      </div>
      <img
        src={town}
        alt=""
        className="aspect-video w-full rounded-2xl object-cover"
      />
    </div>
  );
}

function Blocks({ count }: Readonly<{ count: 2 | 3 }>) {
  return (
    <div
      className={cn(
        'grid gap-4',
        count === 3 ? '@lg:grid-cols-3' : '@lg:grid-cols-2',
      )}
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-28 animate-none rounded-2xl" />
      ))}
    </div>
  );
}

function Lines() {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      <Skeleton className="h-3 w-1/3 animate-none" />
      <Skeleton className="h-2.5 w-full animate-none" />
      <Skeleton className="h-2.5 w-11/12 animate-none" />
      <Skeleton className="h-2.5 w-2/3 animate-none" />
    </div>
  );
}
