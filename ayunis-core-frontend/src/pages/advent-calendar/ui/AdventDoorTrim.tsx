import { boardPosition } from '@/pages/advent-calendar/lib/door-order';

type Motif = 'stars' | 'snowflakes' | 'trees' | 'snow' | 'mixed';
type Size = 'sm' | 'md' | 'lg';
type Corner = 'br' | 'bl' | 'bottom';

interface Pattern {
  motif: Motif;
  size: Size;
  corner: Corner;
}

const MOTIFS: Motif[] = ['stars', 'snowflakes', 'trees', 'snow', 'mixed'];
const SIZES: Size[] = ['md', 'sm', 'lg'];
const CORNERS: Corner[] = ['br', 'bottom', 'bl', 'br'];

const HOLLY_DAY = 16;

function patternFor(day: number): Pattern | null {
  if (day === 24 || day === HOLLY_DAY) return null;
  const position = boardPosition(day);
  return {
    motif: MOTIFS[position % MOTIFS.length],
    size: SIZES[(position + day) % SIZES.length],
    corner: CORNERS[day % CORNERS.length],
  };
}

function Holly() {
  return (
    <svg viewBox="0 0 48 40" className="advent-trim__holly" aria-hidden>
      <path
        d="M24 24C18 14 8 14 3 20c4 0 5 3 3 5 4-1 6 2 5 5 4-3 9-3 13-6Z"
        fill="#5f9a78"
      />
      <path
        d="M24 24c6-10 16-10 21-4-4 0-5 3-3 5-4-1-6 2-5 5-4-3-9-3-13-6Z"
        fill="#4f8a68"
      />
      <circle cx="21" cy="25" r="3.4" fill="#e5484d" />
      <circle cx="27.5" cy="24" r="3.4" fill="#d63c42" />
      <circle cx="24" cy="29.5" r="3.4" fill="#e5484d" />
      <circle cx="20" cy="24" r="1" fill="white" opacity="0.7" />
    </svg>
  );
}

interface AdventDoorTrimProps {
  day: number;
  plain: boolean;
}

export function AdventDoorTrim({ day, plain }: Readonly<AdventDoorTrimProps>) {
  if (day === HOLLY_DAY) {
    return (
      <span aria-hidden className="advent-trim" data-trim="holly">
        <Holly />
      </span>
    );
  }
  const pattern = plain ? null : patternFor(day);
  if (!pattern) return null;
  return (
    <span
      aria-hidden
      className="advent-trim"
      data-trim={pattern.motif}
      data-size={pattern.size}
      data-corner={pattern.corner}
    />
  );
}
