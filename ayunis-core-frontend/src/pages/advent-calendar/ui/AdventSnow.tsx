function flakes(count: number, offset: number) {
  return Array.from({ length: count }, (_, step) => {
    const index = step + offset;
    return {
      left: ((index * 37) % 100) + ((index * 13) % 7) / 7,
      size: 2 + ((index * 7) % 4),
      fall: 12 + ((index * 11) % 10),
      delay: -((index * 17) % 20),
      sway: 2.5 + ((index * 3) % 5) * 0.5,
      opacity: 0.45 + ((index * 5) % 4) * 0.12,
    };
  });
}

const BACK_FLAKES = flakes(56, 0);
const FRONT_FLAKES = flakes(18, 57);

export function AdventSnow({ front = false }: Readonly<{ front?: boolean }>) {
  const list = front ? FRONT_FLAKES : BACK_FLAKES;
  return (
    <div
      aria-hidden
      className={
        front ? 'advent-snow-front' : 'absolute inset-0 overflow-hidden'
      }
      data-testid="advent-calendar-snow"
    >
      {list.map((flake) => (
        <span
          key={flake.left}
          className="advent-snowfall"
          style={{
            left: `${flake.left}%`,
            animationDuration: `${flake.fall}s`,
            animationDelay: `${flake.delay}s`,
          }}
        >
          <span
            className="advent-flake"
            style={{
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: `${flake.sway}s`,
            }}
          />
        </span>
      ))}
    </div>
  );
}
