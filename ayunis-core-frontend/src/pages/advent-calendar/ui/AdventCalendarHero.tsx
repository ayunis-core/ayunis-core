import { Trans, useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';
import { litCandleCount } from '@/features/advent-calendar';
import { daysUntilChristmasEve } from '@/pages/advent-calendar/lib/christmas-countdown';

interface AdventCalendarHeroProps {
  now: Date;
  firstName: string | null;
}

export function AdventCalendarHero({
  now,
  firstName,
}: Readonly<AdventCalendarHeroProps>) {
  const { t } = useTranslation('advent-calendar');
  const days = daysUntilChristmasEve(now);

  return (
    <header className="relative flex flex-col gap-6">
      <h1 className="advent-hero__title text-[2.125rem] text-balance sm:text-[2.625rem] lg:text-[3.25rem]">
        <span className="advent-hero__line">
          {firstName
            ? t('hero.greeting', { name: firstName })
            : t('hero.greetingWithoutName')}
        </span>
        <span className="advent-hero__line advent-hero__subline">
          <Trans
            t={t}
            i18nKey={christmasLineKey(days)}
            count={days}
            components={{
              glow: <span className="advent-hero__glow-word" />,
              candle: <HeroCandles lit={litCandleCount(now)} />,
            }}
          />
        </span>
      </h1>
      <p className="advent-hero__intro max-w-2xl text-sm text-muted-foreground text-pretty sm:text-[15px]">
        {t('hero.intro')}
      </p>
    </header>
  );
}

function christmasLineKey(days: number) {
  if (days > 0) return 'hero.daysLeft' as const;
  if (days === 0) return 'hero.christmasEve' as const;
  return 'hero.afterChristmas' as const;
}

const CANDLE_COUNT = 4;

function HeroCandles({ lit }: Readonly<{ lit: number }>) {
  return (
    <span className="advent-hero__candles">
      {Array.from({ length: CANDLE_COUNT }, (_, index) => (
        <HeroCandle key={index} index={index} isLit={index < lit} />
      ))}
    </span>
  );
}

function HeroCandle({
  index,
  isLit,
}: Readonly<{ index: number; isLit: boolean }>) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 32"
      className="advent-hero__candle"
      data-lit={isLit}
      style={{ '--i': index } as CSSProperties}
    >
      {isLit && (
        <>
          <ellipse cx="10" cy="7" rx="7" ry="8" className="advent-hero__halo" />
          <path
            d="M10 1.5c2.2 2.6 3 4.4 3 5.8a3 3 0 0 1-6 0c0-1.4.8-3.2 3-5.8Z"
            className="advent-hero__flame"
          />
        </>
      )}
      <path d="M10 10.5v2" stroke="currentColor" strokeWidth="1.2" />
      <rect x="6" y="12.5" width="8" height="17" rx="2" fill="currentColor" />
    </svg>
  );
}
