const totals: Partial<Record<string, { week: number[]; month: number[] }>> = {
  service: { week: [158, 362, 14], month: [642, 1527, 51] },
  law: { week: [26, 62, 7], month: [114, 249, 21] },
};

const weekdayShare = [0.4, 1.2, 1.3, 1.1, 1.4, 1, 0.5];

export function sampleStats(id: string, month: boolean) {
  const stats = totals[id];
  if (!stats) return [0, 0, 0];
  return month ? stats.month : stats.week;
}

function spread(total: number, days: Date[]) {
  const shares = days.map((day) => weekdayShare[day.getUTCDay()]);
  const sum = shares.reduce((a, b) => a + b, 0);
  const values = shares.map((share) => Math.floor((total * share) / sum));
  const rest = total - values.reduce((a, b) => a + b, 0);
  values[values.length - 1] += rest;
  return values;
}

export function sampleSeries(id: string, month: boolean, today: Date) {
  const [, questions, misses] = sampleStats(id, month);
  const count = month ? 30 : 7;
  const days = Array.from({ length: count }, (_, index) => {
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() - (count - 1 - index));
    return day;
  });
  const missed = spread(misses, days);
  return spread(questions, days).map((asked, index) => ({
    date: days[index].toISOString().slice(0, 10),
    answered: Math.max(0, asked - missed[index]),
    misses: missed[index],
  }));
}
