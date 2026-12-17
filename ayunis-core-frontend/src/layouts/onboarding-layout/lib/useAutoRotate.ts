import { useEffect, useState } from 'react';
import { useShowcaseStill } from './showcase-motion';

export function useAutoRotate(count: number, intervalMs = 10500) {
  const [index, setIndex] = useState(0);
  const still = useShowcaseStill();

  useEffect(() => {
    if (count <= 1 || still) {
      return;
    }
    const id = setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, intervalMs);
    return () => clearInterval(id);
  }, [count, intervalMs, still]);

  return { index };
}
