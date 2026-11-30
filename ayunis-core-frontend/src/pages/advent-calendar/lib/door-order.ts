const DOOR_ORDER = [
  15, 9, 21, 4, 23, 6, 7, 13, 1, 20, 2, 19, 10, 14, 17, 18, 16, 11, 5, 12, 3,
  22, 8, 24,
];

export function boardPosition(day: number): number {
  const index = DOOR_ORDER.indexOf(day);
  return index === -1 ? DOOR_ORDER.length : index;
}
