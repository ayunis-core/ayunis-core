export type OfficeGreetingPeriod =
  | 'earlyMorning'
  | 'morningStart'
  | 'lateMorning'
  | 'lunchBreak'
  | 'earlyAfternoon'
  | 'lateAfternoon'
  | 'evening'
  | 'night';

export interface LocalizedOfficeGreeting {
  readonly de: string;
  readonly en: string;
}

export type OfficeGreetingSet<Greeting extends LocalizedOfficeGreeting> =
  Readonly<Record<OfficeGreetingPeriod, readonly Greeting[]>>;

const periods: readonly [number, OfficeGreetingPeriod][] = [
  [6, 'night'],
  [8, 'earlyMorning'],
  [10, 'morningStart'],
  [12, 'lateMorning'],
  [13, 'lunchBreak'],
  [15, 'earlyAfternoon'],
  [17, 'lateAfternoon'],
  [21, 'evening'],
  [24, 'night'],
];

export function resolveOfficeGreetingPeriod(
  hour: number,
): OfficeGreetingPeriod {
  return periods.find(([end]) => hour < end)?.[1] ?? 'night';
}

export function selectOfficeGreeting<Greeting extends LocalizedOfficeGreeting>(
  greetings: OfficeGreetingSet<Greeting>,
  hour: number,
  random: () => number = Math.random,
): Greeting {
  const options = greetings[resolveOfficeGreetingPeriod(hour)];
  return options[Math.floor(random() * options.length)];
}
