import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MessageRequestContext } from '#/shared/model/message-request.ts';
import { copyableMessageContent } from '#/shared/lib/copyable-message-content.ts';
import {
  Markdown,
  PiiMaskProvider,
  SourceCitationProvider,
  type MarkdownProps,
  type PiiMaskEntry,
} from './index';

const CHUNK_ID = '123e4567-e89b-12d3-a456-426614174000';
const MASK: PiiMaskEntry = {
  id: 'mask-1',
  token: '{{pii:PERSON_NAME_1}}',
  value: 'Elif Kaya',
  category: 'person_name',
  unmasked: false,
};

function renderAnswer(markdown: string, props: Partial<MarkdownProps> = {}) {
  const onUnmaskRequest = vi.fn();
  const onCitationClick = vi.fn();
  const send = vi.fn<(text: string) => void>();
  const { container } = render(
    <PiiMaskProvider masks={[MASK]} onUnmaskRequest={onUnmaskRequest}>
      <SourceCitationProvider onCitationClick={onCitationClick}>
        <MessageRequestContext.Provider value={{ canSend: true, send }}>
          <Markdown
            renderLegalReferences
            renderSourceCitations
            renderUrlReferences
            renderVisuals
            {...props}
          >
            {markdown}
          </Markdown>
        </MessageRequestContext.Provider>
      </SourceCitationProvider>
    </PiiMaskProvider>,
  );
  return { container, onUnmaskRequest, onCitationClick, send };
}

describe('visuals in Markdown', () => {
  it('stay plain Markdown where they are not switched on', () => {
    const { container } = renderAnswer(':::card[Titel]\nText\n:::', {
      renderVisuals: false,
    });

    expect(screen.queryByTestId('visual-card')).toBeNull();
    expect(container.textContent).toContain(':::card[Titel]');
  });

  it('keep names, citations and links in titles and labels usable', () => {
    const { container, onUnmaskRequest, onCitationClick } = renderAnswer(
      [
        `:::card[Antrag von ${MASK.token} {{source:${CHUNK_ID}|Satzung S. 3}}]`,
        '::badge[{{url:https://www.example.org/frist}}]',
        '- [ ] nach {{legal:DE/BGB/sec_433/par_2}}',
        ':::',
      ].join('\n'),
    );

    fireEvent.click(screen.getByTestId('pii-mask'));
    fireEvent.click(screen.getByTestId('source-citation'));

    expect(onUnmaskRequest).toHaveBeenCalledWith(MASK);
    expect(onCitationClick).toHaveBeenCalledWith({
      chunkId: CHUNK_ID,
      label: 'Satzung S. 3',
    });
    expect(screen.getByTestId('url-reference').getAttribute('href')).toBe(
      'https://www.example.org/frist',
    );
    expect(screen.getByTestId('legal-reference').textContent).toBe(
      '§ 433 Abs. 2 BGB',
    );
    expect(container.textContent).not.toMatch(/\{\{|::/);
  });

  it('follow the ticks of their own checklist with an open-ended progress bar', () => {
    renderAnswer(
      [
        ':::columns',
        '::column[A]',
        '::progress[Unterlagen A]',
        '- [x] Ausweis',
        '- [ ] Foto',
        '::column[B]',
        '::progress[Unterlagen B]',
        '- [ ] Vollmacht',
        ':::',
      ].join('\n'),
    );
    const progress = () =>
      screen
        .getAllByRole('progressbar')
        .map((bar) => bar.getAttribute('aria-valuenow'));
    expect(progress()).toEqual(['50', '0']);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Foto' }));
    expect(progress()).toEqual(['100', '0']);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ausweis' }));
    expect(progress()).toEqual(['50', '0']);
  });

  it('send masked names in a button’s message as tokens, never the names', () => {
    const { send, onUnmaskRequest, onCitationClick } = renderAnswer(
      [
        `:::card[Antrag von ${MASK.token}]`,
        `- [x] Ausweis von ${MASK.token} {{source:${CHUNK_ID}|Satzung S. 3}}`,
        '- [ ] **Mietvertrag** nach {{legal:DE/BGB/sec_433/par_2}}.',
        `::button[Brief an ${MASK.token} {{source:${CHUNK_ID}|Satzung S. 3}}]`,
        ':::',
      ].join('\n'),
    );
    const button = screen.getByTestId('visual-button');

    expect(button.textContent).toBe('Brief an Elif Kaya ');
    fireEvent.click(within(button).getByText('Elif Kaya'));

    expect(send.mock.calls).toEqual([
      [
        [
          `Brief an ${MASK.token}`,
          `chat.visuals.ticked Ausweis von ${MASK.token}`,
          'chat.visuals.open Mietvertrag nach § 433 Abs. 2 BGB',
        ].join('\n\n'),
      ],
    ]);
    expect(onUnmaskRequest).not.toHaveBeenCalled();
    expect(onCitationClick).not.toHaveBeenCalled();
  });

  it('show a placeholder only while the answer streams', () => {
    const cutOff = ':::card[Antrag]\n- [x] Ausweis\n- [ ] Mietver';

    const streaming = renderAnswer(cutOff, { isStreaming: true });
    expect(screen.getAllByTestId('visual-skeleton')).toHaveLength(1);
    expect(streaming.container.textContent).not.toContain('Mietver');
    streaming.container.remove();

    const stopped = renderAnswer(cutOff);
    expect(screen.queryByTestId('visual-skeleton')).toBeNull();
    expect(stopped.container.textContent).toContain('Mietver');
  });

  it('copy as headings and lists without controls or icons', () => {
    const { container } = renderAnswer(
      [
        ':::card[Unterlagen]{icon=file-text}',
        '::progress[Vollständig]{value=50}',
        '- [x] Mietvertrag',
        ':::',
        ':::list{marker=number}',
        '- **Prüfen** Zwei Wochen',
        ':::',
      ].join('\n'),
    );

    const { html } = copyableMessageContent(container);
    const copy = document.createElement('div');
    copy.innerHTML = html;

    expect(copy.querySelector('h4')?.textContent).toBe('Unterlagen');
    expect(copy.querySelector('ul > li')?.textContent).toBe('Mietvertrag');
    expect(copy.querySelector('ol > li')?.textContent).toBe(
      'PrüfenZwei Wochen',
    );
    expect(copy.querySelector('button, svg, [role="progressbar"]')).toBeNull();
  });

  describe('charts', () => {
    const CHART = [
      `:::chart[Anträge von ${MASK.token}]`,
      '| Jahr | Anträge |',
      '| --- | --- |',
      `| ${MASK.token} 2024 | 1.200 {{source:${CHUNK_ID}\\|Satzung S. 3}} |`,
      `| 2025 | 1.350 {{source:${CHUNK_ID}\\|Satzung S. 3}} |`,
      ':::',
    ].join('\n');

    it('copy as their table, without the drawing', async () => {
      const { container } = renderAnswer(CHART);
      await screen.findByRole('button', { name: 'chat.visuals.downloadChart' });

      const copy = document.createElement('div');
      copy.innerHTML = copyableMessageContent(container).html;
      expect(
        Array.from(copy.querySelectorAll('tr'), (row) =>
          Array.from(row.children, (cell) => cell.textContent.trim()),
        ),
      ).toEqual([
        ['Jahr', 'Anträge'],
        ['Elif Kaya 2024', '1.200'],
        ['2025', '1.350'],
      ]);
      expect(copy.querySelector('svg, style, .recharts-wrapper')).toBeNull();
    });

    it('offer the sources of their numbers once, where users can reach them', async () => {
      const { onCitationClick } = renderAnswer(CHART);
      await screen.findByRole('button', { name: 'chat.visuals.downloadChart' });

      fireEvent.click(screen.getByTestId('source-citation'));

      expect(onCitationClick).toHaveBeenCalledWith({
        chunkId: CHUNK_ID,
        label: 'Satzung S. 3',
      });
    });
  });
});
