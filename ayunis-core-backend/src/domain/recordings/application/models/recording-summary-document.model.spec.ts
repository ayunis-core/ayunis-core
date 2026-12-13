import { recordingSummaryDocumentHtml } from './recording-summary-document.model';

describe('recordingSummaryDocumentHtml', () => {
  it('titles the document with the escaped recording name and renders the Markdown summary', () => {
    const html = recordingSummaryDocumentHtml(
      'Bauausschuss <Juli> & Haushalt',
      '## Beschlüsse\n\n- **Radweg** wird gebaut',
      [],
    );

    expect(html).toContain('<h1>Bauausschuss &lt;Juli&gt; &amp; Haushalt</h1>');
    expect(html).toContain('<h2>Beschlüsse</h2>');
    expect(html).toContain('<li><strong>Radweg</strong> wird gebaut</li>');
  });

  it('names the speakers, escaped like the title, and leaves no speaker token', () => {
    const html = recordingSummaryDocumentHtml(
      'Bauausschuss',
      '## Teilnehmende\n\n- {{speaker:1}} (Vorsitz)\n- {{speaker:2}}',
      [
        {
          number: 1,
          label: 'speaker_0',
          name: 'Weber <img src=x>',
          suggested: false,
        },
        { number: 2, label: 'speaker_1', name: null, suggested: false },
      ],
    );

    expect(html).toContain('<li>Weber &lt;img src=x&gt; (Vorsitz)</li>');
    expect(html).toContain('<li>Speaker 2</li>');
    expect(html).not.toContain('{{speaker:');
  });
});
