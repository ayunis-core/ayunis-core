import { useEffect, useRef, type CSSProperties } from 'react';
import sleighRideUrl from '@/pages/advent-calendar/assets/santa-sleigh-ride.json?url';

const FLIGHT_MS = 4400;
const CONTENT_VIEW_BOX = '100 130 580 300';

function SleighRide() {
  const container = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let cancelled = false;
    let destroy: (() => void) | undefined;
    void Promise.all([
      import('lottie-web/build/player/lottie_light'),
      fetch(sleighRideUrl).then(
        (response) => response.json() as Promise<object>,
      ),
    ]).then(([{ default: lottie }, animationData]) => {
      if (cancelled || !container.current) return;
      const animation = lottie.loadAnimation({
        container: container.current,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData,
      });
      const crop = () =>
        container.current
          ?.querySelector('svg')
          ?.setAttribute('viewBox', CONTENT_VIEW_BOX);
      crop();
      animation.addEventListener('DOMLoaded', crop);
      destroy = () => animation.destroy();
    });
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, []);

  return <span ref={container} className="advent-sleigh__art" />;
}

interface AdventSleighIntroProps {
  onDone: () => void;
}

export function AdventSleighIntro({
  onDone,
}: Readonly<AdventSleighIntroProps>) {
  useEffect(() => {
    const timer = setTimeout(onDone, FLIGHT_MS + 200);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <button
      type="button"
      aria-hidden
      tabIndex={-1}
      className="advent-intro"
      onClick={onDone}
    >
      <span className="advent-sleigh">
        <span className="advent-sleigh__trail">
          {Array.from({ length: 14 }, (_, index) => (
            <span
              key={index}
              className="advent-sleigh__spark"
              style={
                {
                  top: `${(index * 37) % 100}%`,
                  '--size': `${2 + (index % 3)}px`,
                  animationDelay: `${index * -0.09}s`,
                  animationDuration: `${0.9 + ((index * 7) % 5) * 0.12}s`,
                } as CSSProperties
              }
            />
          ))}
        </span>
        <SleighRide />
      </span>
    </button>
  );
}
