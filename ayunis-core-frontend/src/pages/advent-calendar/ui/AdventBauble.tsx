import type { CSSProperties } from 'react';

const BAUBLES: Partial<
  Record<number, { x: number; drop: number; tone: string }>
> = {
  2: { x: 74, drop: 30, tone: 'accent' },
  5: { x: 68, drop: 42, tone: 'warm' },
  9: { x: 76, drop: 26, tone: 'light' },
  12: { x: 70, drop: 36, tone: 'blush' },
  15: { x: 74, drop: 44, tone: 'accent' },
  19: { x: 68, drop: 30, tone: 'warm' },
  22: { x: 76, drop: 38, tone: 'light' },
};

export function AdventBauble({ day }: Readonly<{ day: number }>) {
  const bauble = BAUBLES[day];
  if (!bauble) return null;
  return (
    <span
      aria-hidden
      className="advent-bauble"
      data-tone={bauble.tone}
      style={
        {
          '--x': `${bauble.x}%`,
          '--drop': `${bauble.drop}cqmin`,
          '--i': day,
        } as CSSProperties
      }
    >
      <span className="advent-bauble__string" />
      <span className="advent-bauble__cap" />
      <span className="advent-bauble__ball" />
    </span>
  );
}
