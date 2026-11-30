import {
  Cheeks,
  Eyes,
  GOLD,
  HOLLY,
  INK,
  LAVENDER,
  SKIN,
} from './AdventPeekerParts';

export function PeekingPenguin() {
  return (
    <>
      <ellipse
        cx="8.5"
        cy="32"
        rx="2.6"
        ry="6"
        fill={INK}
        className="advent-peeker__wing is-left"
      />
      <ellipse
        cx="31.5"
        cy="32"
        rx="2.6"
        ry="6"
        fill={INK}
        className="advent-peeker__wing is-right"
      />
      <ellipse cx="20" cy="30" rx="12" ry="14" fill={INK} />
      <ellipse cx="20" cy="29" rx="8.5" ry="10" fill="white" />
      <circle cx="16.5" cy="21.5" r="4.5" fill="white" />
      <circle cx="23.5" cy="21.5" r="4.5" fill="white" />
      <Eyes y={21.5} spread={3.3} />
      <path d="M18.3 24.2h3.4L20 26.6Z" fill="#f2a05a" />
      <Cheeks y={25} spread={5.4} />
      <g className="advent-peeker__hat">
        <path d="M11.5 16.5Q19 1.5 30.5 10.5L29.5 16.5Z" fill={HOLLY} />
        <rect x="10" y="14.6" width="20.5" height="3.4" rx="1.7" fill="white" />
        <circle cx="31" cy="10.5" r="2.2" fill="white" />
      </g>
    </>
  );
}

export function PeekingSanta() {
  return (
    <>
      <g className="advent-peeker__hat">
        <path d="M10 18Q17 1.5 31.5 9.5L30.5 18Z" fill={HOLLY} />
        <circle cx="31.5" cy="9.8" r="2.5" fill="white" />
      </g>
      <circle cx="20" cy="24.5" r="8" fill={SKIN} />
      <rect x="8.5" y="15.8" width="23" height="4.2" rx="2.1" fill="white" />
      <Eyes y={23.4} spread={3} />
      <path
        d="M11.5 25.5C12 34 16 38.5 20 38.5S28 34 28.5 25.5C26 28.6 23 29 20 29S14 28.6 11.5 25.5Z"
        className="advent-peeker__snow"
      />
      <path
        d="M15.5 28.4C17.5 26.8 19 27.3 20 28.4 21 27.3 22.5 26.8 24.5 28.4 22.5 30 21 29.5 20 28.8 19 29.5 17.5 30 15.5 28.4Z"
        fill="white"
      />
      <circle cx="20" cy="26.4" r="1.3" fill="#e89a8a" />
      <Cheeks y={26} spread={5.6} />
    </>
  );
}

const TREE_TIERS = [
  { top: 21, base: 38.5, half: 16.5, sag: 4 },
  { top: 15, base: 30, half: 13.5, sag: 3.5 },
  { top: 9, base: 22, half: 10.5, sag: 3 },
  { top: 4, base: 14.5, half: 7.5, sag: 2.5 },
];

export function PeekingTree() {
  return (
    <>
      <rect x="18.2" y="38" width="3.6" height="6" rx="0.8" fill="#8a6a50" />
      {TREE_TIERS.map(({ top, base, half, sag }) => (
        <g key={top}>
          <path
            d={`M20 ${top}L${20 + half} ${base}Q20 ${base + sag} ${20 - half} ${base}Z`}
            fill="#5f9a78"
          />
          <path
            d={`M20 ${top}L${20 + half} ${base}Q${20 + half / 2} ${base + sag * 0.9} 20 ${base + sag / 2}Z`}
            fill="#3f7457"
            opacity="0.55"
          />
        </g>
      ))}
      <path
        d="M11.5 26.5Q20 31 29.5 24.5M8 34.5Q20 39.5 33 32"
        fill="none"
        stroke={GOLD}
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeDasharray="0.1 2.2"
      />
      <circle cx="16" cy="18.5" r="1.3" fill="#b3aedb" />
      <circle cx="24.5" cy="20.5" r="1.2" fill="#f4b6c8" />
      <circle cx="13.5" cy="30" r="1.4" fill={GOLD} />
      <circle cx="23" cy="28.5" r="1.3" fill="#b3aedb" />
      <circle cx="28.5" cy="35.5" r="1.4" fill="#f4b6c8" />
      <circle cx="17.5" cy="36.5" r="1.3" fill={LAVENDER} />
      <path
        d="m20 .8 1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4Z"
        fill={GOLD}
      />
    </>
  );
}

export function PeekingPolarBear() {
  return (
    <>
      <circle cx="11.5" cy="15" r="3.6" className="advent-peeker__snow" />
      <circle cx="28.5" cy="15" r="3.6" className="advent-peeker__snow" />
      <circle cx="11.5" cy="15" r="1.6" fill="#f4d6de" />
      <circle cx="28.5" cy="15" r="1.6" fill="#f4d6de" />
      <ellipse
        cx="20"
        cy="25"
        rx="11.5"
        ry="10.5"
        className="advent-peeker__snow"
      />
      <ellipse cx="20" cy="29" rx="5.2" ry="3.8" fill="#f3ece6" />
      <ellipse cx="20" cy="27.4" rx="1.9" ry="1.35" fill={INK} />
      <Eyes y={22.5} spread={4.3} />
      <Cheeks y={27} spread={7.2} />
      <rect x="8" y="34" width="24" height="5" rx="2.5" fill={LAVENDER} />
      <rect x="24" y="36" width="4" height="8" rx="1.5" fill={LAVENDER} />
    </>
  );
}

export function PeekingGingerbread() {
  return (
    <>
      <g className="advent-peeker__arm">
        <path
          d="M28 34q5-2.5 8.5-8.5"
          fill="none"
          stroke="#c98a52"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M33.6 28.6l2 1.2"
          fill="none"
          stroke="white"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </g>
      <path d="M8 31q12-5 24 0v13H8Z" fill="#c98a52" />
      <circle cx="20" cy="21" r="9" fill="#c98a52" />
      <Eyes y={20} spread={3.2} size={1.3} />
      <path
        d="M16.4 23.6q3.6 3.2 7.2 0"
        fill="none"
        stroke="white"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M12.5 15.5q1.5-2 3 0M24.5 15.5q1.5-2 3 0"
        fill="none"
        stroke="white"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <circle cx="20" cy="34" r="1.3" fill={HOLLY} />
      <circle cx="20" cy="39" r="1.3" fill={GOLD} />
      <Cheeks y={23} spread={6} />
    </>
  );
}
