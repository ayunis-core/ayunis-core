import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyableMessageContent } from '#/shared/lib/copyable-message-content.ts';
import Markdown from './Markdown';
import { SourceCitationProvider } from './source-citation-context';

describe('streaming Markdown word reveal', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps already visible words mounted when a paragraph gains words', () => {
    const { container, rerender } = render(
      <Markdown isStreaming>Ein ruhiger</Markdown>,
    );
    const words = () => [...container.querySelectorAll('[data-reveal-word]')];
    const [first, second] = words();
    expect(first?.textContent).toBe('Ein');
    expect(second?.textContent).toBe('ruhiger');

    rerender(<Markdown isStreaming>Ein ruhiger **Abend** am See</Markdown>);
    expect(words()[0]).toBe(first);
    expect(words()[1]).toBe(second);
    expect(
      words()
        .slice(2)
        .map((word) => word.textContent),
    ).toEqual(['Abend', 'am', 'See']);
    expect(container.querySelector('strong')?.textContent).toBe('Abend');
    expect(container.textContent).toBe('Ein ruhiger Abend am See');
    expect(copyableMessageContent(container).html).toContain(
      '<p>Ein ruhiger <strong>Abend</strong> am See</p>',
    );
  });

  it('reveals links and source chips in reading order without breaking their targets', () => {
    const { container, getByRole } = render(
      <SourceCitationProvider onCitationClick={vi.fn()}>
        <Markdown isStreaming renderUrlReferences renderSourceCitations>
          {
            'Vor {{url:https://example.org/path}} {{source:01234567-89ab-cdef-0123-456789abcdef|Quelle}} danach'
          }
        </Markdown>
      </SourceCitationProvider>,
    );
    const link = getByRole('link');
    const citation = getByRole('button');
    const sequence = [...container.querySelectorAll('[data-reveal-word]')];
    expect(sequence[1]?.contains(link)).toBe(true);
    expect(sequence[2]?.contains(citation)).toBe(true);
    expect(sequence).toHaveLength(4);
    expect(copyableMessageContent(container).html).toContain(
      'href="https://example.org/path"',
    );
    expect(citation.getAttribute('data-source-chunk-id')).toBe(
      '01234567-89ab-cdef-0123-456789abcdef',
    );
  });

  it('reveals inline code in reading order and keeps fenced code intact', () => {
    const { container } = render(
      <Markdown isStreaming>
        {'Öffne `/website-betreuung` jetzt.\n\n```js\nconst x = 1;\n```'}
      </Markdown>,
    );
    const words = container.querySelectorAll('[data-reveal-word]');
    expect(words[1]?.querySelector('code')?.textContent).toBe(
      '/website-betreuung',
    );
    expect(words[2]?.textContent).toBe('jetzt.');
    expect(words).toHaveLength(3);
  });

  it('times nested markers with their first word even across an empty item', () => {
    const start = 'Vorab\n\n- **Erster** Punkt\n  1. Unterpunkt\n-';
    const { container, rerender } = render(
      <Markdown isStreaming>{start}</Markdown>,
    );
    const items = container.querySelectorAll('li');
    expect(items).toHaveLength(3);
    expect(items[2].style.animationDelay).toBe('');

    rerender(<Markdown isStreaming>{start + ' Weiter'}</Markdown>);
    for (const item of items) {
      const first = item.querySelector<HTMLElement>('[data-reveal-word]');
      expect(item.style.animationDelay).toBe(first?.style.animationDelay);
      expect(item.style.animationDuration).toBe(first?.style.animationDuration);
    }
    expect(copyableMessageContent(container).html).not.toContain('animation');
  });

  it('schedules blocks and inline tokens in reading order without splitting code or cells', () => {
    const { container } = render(
      <Markdown isStreaming>
        {[
          'Start',
          '---',
          '| Ort |\n| --- |\n| Berlin |',
          '```js\nconst x = 1;\n```',
          '![Bild](/bild.png) {{speaker:2}} {{pii:PERSON_1}} Ende',
        ].join('\n\n')}
      </Markdown>,
    );
    const parts = [
      ...container.querySelectorAll<HTMLElement>(
        '[data-reveal-word], [data-reveal-part]',
      ),
    ];
    expect(parts.map((part) => part.tagName)).toEqual([
      'SPAN',
      'HR',
      'THEAD',
      'TR',
      'DIV',
      'SPAN',
      'SPAN',
      'SPAN',
      'SPAN',
    ]);
    const delays = parts.map((part) => parseFloat(part.style.animationDelay));
    expect(delays.every((delay, i) => !i || delay > delays[i - 1])).toBe(true);
    expect(copyableMessageContent(container).html).not.toContain('animation');
  });

  it('synchronizes quote borders and task boxes with their text', () => {
    const { container } = render(
      <Markdown isStreaming>{'Vorab\n\n> Zitat\n\n- [x] Fertig'}</Markdown>,
    );
    for (const selector of ['blockquote', 'input']) {
      const marker = container.querySelector<HTMLElement>(selector);
      const word = container.querySelector<HTMLElement>(
        selector === 'input'
          ? 'li [data-reveal-word]'
          : 'blockquote [data-reveal-word]',
      );
      expect(marker?.style.animationDelay).toBe(word?.style.animationDelay);
    }
  });

  it('keeps finished lists and quotes free of reveal styles when copied', () => {
    vi.useFakeTimers();
    const text = '> Zitat\n\n- Beispiel';
    const { container, rerender } = render(
      <Markdown isStreaming>{text}</Markdown>,
    );
    rerender(<Markdown>{text}</Markdown>);
    act(() => {
      vi.runOnlyPendingTimers();
    });
    expect(copyableMessageContent(container).html).not.toContain('animation');
  });

  it('lets the last words finish fading after the stream ends', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(
      <Markdown isStreaming>Ein</Markdown>,
    );
    rerender(<Markdown>Ein Abend</Markdown>);
    expect(container.querySelectorAll('[data-reveal-word]')).toHaveLength(2);

    act(() => {
      vi.runOnlyPendingTimers();
    });
    expect(container.querySelector('[data-reveal-word]')).toBeNull();
    expect(container.textContent).toBe('Ein Abend');
  });
});
