import { marked } from 'marked';
import {
  resolveSpeakerNames,
  type RecordingSpeaker,
} from 'src/domain/recordings/application/models/recording-speaker.model';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

/**
 * The summary as a document: the recording's name as its title, then the
 * Markdown with its speakers named.
 */
export function recordingSummaryDocumentHtml(
  recordingName: string,
  markdown: string,
  speakers: RecordingSpeaker[],
): string {
  const named = resolveSpeakerNames(markdown, speakers, escapeHtml);
  return `<h1>${escapeHtml(recordingName)}</h1>\n${marked.parse(named, { async: false })}`;
}
