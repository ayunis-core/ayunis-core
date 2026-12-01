import { recordingSummaryDocumentHtml } from './recording-summary-document';

describe('recordingSummaryDocumentHtml', () => {
  it('titles the document with the escaped recording name and renders the Markdown summary', () => {
    const html = recordingSummaryDocumentHtml(
      'Bauausschuss <Juli> & Haushalt',
      '## Beschlüsse\n\n- **Radweg** wird gebaut',
    );

    expect(html).toContain('<h1>Bauausschuss &lt;Juli&gt; &amp; Haushalt</h1>');
    expect(html).toContain('<h2>Beschlüsse</h2>');
    expect(html).toContain('<li><strong>Radweg</strong> wird gebaut</li>');
  });
});
