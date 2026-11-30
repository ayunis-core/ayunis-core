import type { ComponentType, ReactNode } from 'react';
import {
  Bell,
  BellRing,
  Candy,
  CandyCane,
  Coffee,
  Cookie,
  Gift,
  MoonStar,
  Music,
  Snowflake,
  Sparkles,
  Star,
  TreePine,
  Trees,
} from 'lucide-react';

type MotifIcon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;

function lineIcon(paths: ReactNode): MotifIcon {
  return function LineIcon(props) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
      >
        {paths}
      </svg>
    );
  };
}

const SantaClaus = lineIcon(
  <>
    <path d="M5.5 10.5C6.5 6 9 3 13 3c2.6 0 4.3 1.6 5.2 4" />
    <circle cx="19.2" cy="8.6" r="1.4" />
    <rect x="4" y="10.5" width="16" height="2.6" rx="1.3" />
    <path d="M6 13.1c0 4.3 2.7 7.9 6 7.9s6-3.6 6-7.9" />
    <path d="M10 15.2h.01M14 15.2h.01" />
    <path d="M10.2 18c1.1.7 2.5.7 3.6 0" />
  </>,
);

const SantaHat = lineIcon(
  <>
    <path d="M4.5 16C6 9 9.5 5 14 5c2.8 0 4.6 1.8 5.4 4.6" />
    <circle cx="19.6" cy="11.4" r="1.6" />
    <rect x="3" y="16" width="18" height="3.5" rx="1.75" />
  </>,
);

const Snowman = lineIcon(
  <>
    <circle cx="12" cy="6.5" r="3" />
    <circle cx="12" cy="15.5" r="5.5" />
    <path d="M12 13.5h.01M12 16.5h.01M11 6h.01M13 6h.01" />
    <path d="M6.6 13 3.5 11M17.4 13l3.1-2" />
  </>,
);

const Reindeer = lineIcon(
  <>
    <path d="M8 12.5c0-1.9 1.8-3.3 4-3.3s4 1.4 4 3.3v3.2a4 4 0 0 1-8 0z" />
    <path d="M9.6 9.6 7.2 5.4 5 6.2M7.2 5.4 7.8 2.8" />
    <path d="m14.4 9.6 2.4-4.2 2.2.8m-2.2-.8-.6-2.6" />
    <path d="M8 11.4 5.6 10.8M16 11.4l2.4-.6" />
    <path d="M10.4 13h.01M13.6 13h.01" />
    <circle cx="12" cy="18.6" r="1.1" fill="currentColor" />
  </>,
);

const Ornament = lineIcon(
  <>
    <circle cx="12" cy="14" r="7" />
    <rect x="10" y="4.2" width="4" height="2.8" rx="0.6" />
    <path d="M12 4.2V2.5" />
    <path d="M5.4 12.4c2.2 1.5 4.4 1.5 6.6 0s4.4-1.5 6.6 0" />
  </>,
);

const Candle = lineIcon(
  <>
    <rect x="8.5" y="10" width="7" height="11.5" rx="1.2" />
    <path d="M12 10V8.2" />
    <path d="M12 2.5c1.6 1.8 2.2 3 2.2 4a2.2 2.2 0 0 1-4.4 0c0-1 .6-2.2 2.2-4z" />
    <path d="M6 21.5h12" />
  </>,
);

const NicholasBoot = lineIcon(
  <>
    <path d="M7 3h7.5v9.2l3.9 2.3a2.6 2.6 0 0 1 1.3 2.2V19a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z" />
    <path d="M7 7h7.5" />
  </>,
);

const Gingerbread = lineIcon(
  <>
    <circle cx="12" cy="5.5" r="2.5" />
    <path d="M9.6 8.6H7.2a2 2 0 0 0 0 4h1.4L7.1 19.4a1.8 1.8 0 0 0 3.3 1.3L12 18l1.6 2.7a1.8 1.8 0 0 0 3.3-1.3l-1.5-6.8h1.4a2 2 0 0 0 0-4h-2.4" />
    <path d="M12 11h.01M12 14h.01" />
  </>,
);

const MOTIFS: Record<number, MotifIcon> = {
  1: Star,
  2: Snowflake,
  3: Cookie,
  4: Candle,
  5: Bell,
  6: NicholasBoot,
  7: Ornament,
  8: CandyCane,
  9: Gift,
  10: Snowman,
  11: Coffee,
  12: SantaClaus,
  13: Reindeer,
  14: Music,
  15: Gingerbread,
  16: MoonStar,
  17: Sparkles,
  18: Candy,
  19: Ornament,
  20: Gift,
  21: Trees,
  22: BellRing,
  23: SantaHat,
  24: TreePine,
};

interface AdventMotifProps {
  day: number;
  className?: string;
}

export function AdventMotif({ day, className }: Readonly<AdventMotifProps>) {
  const Motif = MOTIFS[day] ?? Star;
  return <Motif aria-hidden className={className} />;
}
