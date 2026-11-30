export const INK = '#2b2650';
export const BLUSH = '#f4b6c8';
export const SKIN = '#f6d5c2';
export const LAVENDER = '#8178c3';
export const GOLD = '#f3c969';
export const HOLLY = '#e5484d';

interface EyesProps {
  y: number;
  spread: number;
  size?: number;
}

export function Eyes({ y, spread, size = 1.15 }: Readonly<EyesProps>) {
  return (
    <g className="advent-peeker__eyes">
      <circle cx={20 - spread} cy={y} r={size} fill={INK} />
      <circle cx={20 + spread} cy={y} r={size} fill={INK} />
    </g>
  );
}

export function Cheeks({ y, spread }: Readonly<{ y: number; spread: number }>) {
  return (
    <>
      <circle cx={20 - spread} cy={y} r="1.4" fill={BLUSH} />
      <circle cx={20 + spread} cy={y} r="1.4" fill={BLUSH} />
    </>
  );
}
