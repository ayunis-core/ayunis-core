import type { CSSProperties } from 'react';

import { BLUSH, Eyes } from './AdventPeekerParts';
import { useTranslation } from 'react-i18next';
import {
  PeekingGingerbread,
  PeekingPenguin,
  PeekingPolarBear,
  PeekingSanta,
  PeekingTree,
} from './AdventPeekerFriends';

const FUR = '#d8b48f';
const FUR_DARK = '#c79f78';
const ANTLER = '#9a7655';

function PeekingReindeer() {
  return (
    <>
      <path
        d="M14.5 15C13 10.5 11 8 8.5 6M11.6 9.6 7.6 10.4M12.6 11.8 9.4 14.2M25.5 15C27 10.5 29 8 31.5 6M28.4 9.6l4 .8M27.4 11.8l3.2 2.4"
        fill="none"
        stroke={ANTLER}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <ellipse
        cx="11.5"
        cy="18"
        rx="4"
        ry="2"
        fill={FUR_DARK}
        className="advent-peeker__ear is-left"
      />
      <ellipse
        cx="28.5"
        cy="18"
        rx="4"
        ry="2"
        fill={FUR_DARK}
        className="advent-peeker__ear is-right"
      />
      <path
        d="M12 22c0-5 3.6-8 8-8s8 3 8 8v8c0 5-3.6 9-8 9s-8-4-8-9z"
        fill={FUR}
      />
      <ellipse cx="20" cy="31" rx="5.5" ry="4.5" fill="#efd9c1" />
      <Eyes y={23} spread={3.2} />
      <circle
        cx="20"
        cy="29.4"
        r="2.4"
        fill="#e5484d"
        className="advent-peeker__nose"
      />
      <circle cx="19.2" cy="28.7" r="0.7" fill="white" opacity="0.8" />
      <circle cx="14.6" cy="26.4" r="1.4" fill={BLUSH} />
      <circle cx="25.4" cy="26.4" r="1.4" fill={BLUSH} />
    </>
  );
}

const PEEKERS = {
  reindeer: PeekingReindeer,
  penguin: PeekingPenguin,
  santa: PeekingSanta,
  tree: PeekingTree,
  gingerbread: PeekingGingerbread,
  polarBear: PeekingPolarBear,
} as const;

type Move = 'walk-ltr';
type Edge = 'bottom' | 'side' | 'top';

interface Cameo {
  kind: keyof typeof PEEKERS;
  edge?: Edge;
  x?: number;
  move?: Move;
  says?: boolean;
  anchor?: boolean;
  hoverPeek?: boolean;
  peekLoop?: boolean;
}

const CAMEOS: Partial<Record<number, Cameo>> = {
  4: { kind: 'tree', anchor: true },
  6: { kind: 'santa', x: 50, says: true, anchor: true },
  11: { kind: 'reindeer', x: 62, hoverPeek: true },
  12: { kind: 'polarBear', x: 30, anchor: true },
  17: { kind: 'reindeer', x: 64, anchor: true, peekLoop: true },
  20: { kind: 'gingerbread', x: 66, anchor: true },
  23: { kind: 'penguin', move: 'walk-ltr', anchor: true },
};

interface AdventPeekerProps {
  day: number;
  still: boolean;
}

export function AdventPeeker({ day, still }: Readonly<AdventPeekerProps>) {
  const { t } = useTranslation('advent-calendar');
  const cameo = CAMEOS[day];
  if (!cameo || (still && !cameo.anchor && !cameo.hoverPeek)) return null;
  const move = cameo.move;
  const appears = !cameo.anchor && !cameo.hoverPeek && !move;
  const edge = cameo.edge ?? 'bottom';
  const Figure = PEEKERS[cameo.kind];
  const style = {
    '--i': day,
    '--x': `${cameo.move ? 60 : (cameo.x ?? 60)}%`,
    '--appear-duration': `${22 + ((day * 7) % 17)}s`,
    '--appear-delay': `${-((day * 11.3) % 30)}s`,
    animationDelay: `${-((day * 3.7) % 11)}s`,
  } as CSSProperties;

  return (
    <>
      <svg
        aria-hidden
        viewBox="0 0 40 44"
        className="advent-peeker"
        data-kind={cameo.kind}
        data-edge={edge}
        data-move={move}
        data-still={still}
        data-appear={appears}
        data-hover-peek={cameo.hoverPeek === true}
        data-peek-loop={cameo.peekLoop === true}
        style={style}
      >
        <g className="advent-peeker__appear">
          <g className="advent-peeker__bob">
            <Figure />
          </g>
        </g>
      </svg>
      {cameo.says && (
        <span
          aria-hidden
          className="advent-peeker-bubble"
          style={{ '--i': day } as CSSProperties}
        >
          {t('peeker.santa')
            .split(' ')
            .map((word, index) => (
              <span
                key={index}
                className="advent-peeker-bubble__word"
                style={{ '--w': index } as CSSProperties}
              >
                {word}
              </span>
            ))}
        </span>
      )}
    </>
  );
}
