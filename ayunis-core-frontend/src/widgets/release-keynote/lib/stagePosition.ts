export type StagePosition = 'before' | 'active' | 'after';

export function stagePosition(index: number, current: number): StagePosition {
  if (index === current) return 'active';
  return index < current ? 'before' : 'after';
}
