import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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
  const { container } = render(
    <PiiMaskProvider masks={[MASK]} onUnmaskRequest={onUnmaskRequest}>
      <SourceCitationProvider onCitationClick={onCitationClick}>
        <Markdown
          renderLegalReferences
          renderSourceCitations
          renderUrlReferences
          renderVisuals
          {...props}
        >
          {markdown}
        </Markdown>
      </SourceCitationProvider>
    </PiiMaskProvider>,
  );
  return { container, onUnmaskRequest, onCitationClick };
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
});
