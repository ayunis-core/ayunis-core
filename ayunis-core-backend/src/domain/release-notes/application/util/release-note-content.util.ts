import { notificationTextViolation } from 'src/domain/notifications/domain/notification-text';
import type { AnnouncableReleaseNote } from 'src/domain/release-notes/application/models/announcable-release-note.model';
import { RELEASE_NOTE_DEFAULT_LINK_LABEL } from 'src/domain/release-notes/domain/release-notes.constants';

export type ReleaseNoteText =
  | { readonly headline: string; readonly body: string }
  | { readonly violation: string };

/** The headline and markdown body of a note, within the notification limits. */
export function releaseNoteText(note: AnnouncableReleaseNote): ReleaseNoteText {
  const headline = note.title.trim();
  const body = [note.text.trim(), linkMarkdown(note)]
    .filter((part) => part.length > 0)
    .join('\n\n');
  const violation = notificationTextViolation({
    headline,
    subheadline: null,
    body,
  });
  if (violation) return { violation };
  return { headline, body };
}

/** The note's date as `YYYY-MM-DD`, or null when Announcable sends none. */
export function publishedOn(note: AnnouncableReleaseNote): string | null {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(note.date.trim());
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date rolls 31.02. over into March instead of rejecting it.
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

/** The image URL without its query, which carries the expiring signature. */
export function imageSourcePath(imageSrc: string): string | null {
  const url = parseUrl(imageSrc);
  if (!url) return null;
  url.search = '';
  url.hash = '';
  return url.href;
}

function linkMarkdown(note: AnnouncableReleaseNote): string {
  const url = parseUrl(note.ctaHrefOverride.trim());
  if (url?.protocol !== 'https:' && url?.protocol !== 'http:') return '';
  const label = note.ctaLabelOverride.trim() || RELEASE_NOTE_DEFAULT_LINK_LABEL;
  const href = url.href.replaceAll('(', '%28').replaceAll(')', '%29');
  return `[${label.replace(/[[\]]/g, '\\$&')}](${href})`;
}

function parseUrl(value: string): URL | null {
  return URL.canParse(value) ? new URL(value) : null;
}
