export function formatDate(date: string, timeZone?: string) {
  return new Date(date).toLocaleDateString(undefined, {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(date: string): string {
  return new Date(date).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
