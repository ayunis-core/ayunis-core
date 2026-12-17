/** The deck's title as a file name, without characters file systems reject. */
export function deckFileName(title: string): string {
  return title.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'presentation';
}
