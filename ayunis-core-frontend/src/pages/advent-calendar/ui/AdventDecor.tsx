import { AdventSnow } from './AdventSnow';
import type { CSSProperties } from 'react';

const SPARKLE_PATH =
  'M12 0C12.6 7 17 11.4 24 12C17 12.6 12.6 17 12 24C11.4 17 7 12.6 0 12C7 11.4 11.4 7 12 0Z';

interface SparkleProps {
  className?: string;
  style?: CSSProperties;
  tone?: string;
}

function Sparkle({ className, style, tone }: Readonly<SparkleProps>) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      style={style}
      data-tone={tone}
      aria-hidden
    >
      <path d={SPARKLE_PATH} fill="currentColor" />
    </svg>
  );
}

const SKY_STARS = Array.from({ length: 16 }, (_, index) => ({
  top: 4 + ((index * 23) % 38),
  left: 3 + ((index * 41) % 94),
  size: 5 + ((index * 7) % 3) * 3,
  delay: -((index * 13) % 9) * 0.4,
}));

export function AdventSkyStars() {
  return (
    <div aria-hidden className="absolute inset-0">
      {SKY_STARS.map((star) => (
        <Sparkle
          key={`${star.top}-${star.left}`}
          className="advent-sky-star"
          style={{
            top: `${star.top}%`,
            left: `${star.left}%`,
            width: star.size,
            height: star.size,
            animationDelay: `${star.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

export function AdventShootingStars() {
  return (
    <div aria-hidden className="advent-foreground">
      <span className="advent-shooting-star" />
      <AdventSnow front />
    </div>
  );
}

function Tree({ x, scale }: Readonly<{ x: number; scale: number }>) {
  return (
    <g transform={`translate(${x} ${120 - 120 * scale}) scale(${scale})`}>
      <path d="M30 0 52 38H40L60 74H44L66 110H-6L16 74H0L20 38H8Z" />
      <rect x="25" y="110" width="10" height="10" rx="2" />
    </g>
  );
}

export function AdventTrees() {
  return (
    <>
      <svg
        aria-hidden
        viewBox="0 0 220 120"
        className="advent-trees is-back-left"
        preserveAspectRatio="xMinYMax meet"
      >
        <Tree x={30} scale={1} />
        <Tree x={110} scale={0.72} />
      </svg>
      <svg
        aria-hidden
        viewBox="0 0 220 120"
        className="advent-trees is-back-right"
        preserveAspectRatio="xMaxYMax meet"
      >
        <Tree x={60} scale={0.8} />
        <Tree x={140} scale={1} />
      </svg>
      <svg
        aria-hidden
        viewBox="0 0 220 120"
        className="advent-trees is-left"
        preserveAspectRatio="xMinYMax meet"
      >
        <Tree x={6} scale={0.62} />
        <Tree x={52} scale={0.95} />
        <Tree x={120} scale={0.48} />
      </svg>
      <svg
        aria-hidden
        viewBox="0 0 220 120"
        className="advent-trees is-right"
        preserveAspectRatio="xMaxYMax meet"
      >
        <Tree x={40} scale={0.5} />
        <Tree x={88} scale={1} />
        <Tree x={156} scale={0.7} />
      </svg>
    </>
  );
}

const NEXT_DOOR_SPARKLES = [
  { top: '-9%', left: '-7%', size: 16, delay: '0s' },
  { top: '78%', left: '88%', size: 12, delay: '-1.2s' },
  { top: '-6%', left: '84%', size: 9, delay: '-0.6s' },
];

export function AdventNextDoorSparkles() {
  return (
    <>
      {NEXT_DOOR_SPARKLES.map((sparkle) => (
        <Sparkle
          key={sparkle.top + sparkle.left}
          className="advent-next-sparkle"
          style={{
            top: sparkle.top,
            left: sparkle.left,
            width: sparkle.size,
            height: sparkle.size,
            animationDelay: sparkle.delay,
          }}
        />
      ))}
      {RISING_SPARKLES.map((sparkle) => (
        <Sparkle
          key={`rise-${sparkle.left}`}
          className="advent-rising-sparkle"
          tone={sparkle.tone}
          style={
            {
              left: `${sparkle.left}%`,
              width: sparkle.size,
              height: sparkle.size,
              '--drift': `${sparkle.drift}px`,
              animationDelay: `${sparkle.delay}s`,
              animationDuration: `${sparkle.duration}s`,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

const RISING_SPARKLES = Array.from({ length: 7 }, (_, index) => ({
  left: 10 + ((index * 37) % 80),
  size: 6 + ((index * 5) % 3) * 3,
  drift: ((index * 23) % 40) - 20,
  delay: -((index * 0.53) % 3.4),
  duration: 2.8 + ((index * 7) % 5) * 0.3,
  tone: index % 3 === 0 ? 'light' : 'accent',
}));
