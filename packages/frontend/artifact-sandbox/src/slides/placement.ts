import type { CSSProperties } from 'react';

/** A box on the stage, in px from its top left corner. */
export interface Placement {
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
}

/**
 * With `x` and `y` the box is placed on the stage; without them it stays in
 * the slide's flow. Width and height default to filling the parent.
 */
export function placementStyle({
  x,
  y,
  width,
  height,
}: Placement): CSSProperties {
  const placed = x !== undefined && y !== undefined;
  return {
    ...(placed ? { position: 'absolute', left: x, top: y } : {}),
    width: width ?? '100%',
    height: height ?? '100%',
  };
}
