// Always German: the backend does not know the user's UI language.
const berlinDate = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** The name of a recording created without one, until it gets a real one. */
export function placeholderRecordingName(createdAt: Date): string {
  return `Besprechung vom ${berlinDate.format(createdAt)}`;
}
