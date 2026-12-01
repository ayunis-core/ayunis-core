import { marked } from 'marked';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** The summary as a document: the recording's name as its title, then the Markdown. */
export function recordingSummaryDocumentHtml(
  recordingName: string,
  markdown: string,
): string {
  const title = recordingName.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
  return `<h1>${title}</h1>\n${marked.parse(markdown, { async: false })}`;
}
