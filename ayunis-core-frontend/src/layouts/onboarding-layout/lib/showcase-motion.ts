import { createContext, useContext } from 'react';
import { useReducedMotion } from './useReducedMotion';

export const ShowcasePausedContext = createContext(false);

/** True while the showcase stands still: less motion was asked for or it is paused. */
export function useShowcaseStill(): boolean {
  const reduced = useReducedMotion();
  const paused = useContext(ShowcasePausedContext);
  return reduced || paused;
}
