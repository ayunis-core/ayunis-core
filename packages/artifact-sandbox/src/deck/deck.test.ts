import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createDatasetStore } from '../data/store';
import { installLayoutStubs, renderDeck } from './test-support';

const ok = (text: string) =>
  `export default function Slide() { return <h2>${text}</h2>; }`;

beforeAll(installLayoutStubs);

afterEach(() => {
  document.body.innerHTML = '';
});

describe('deck mode', () => {
  it('keeps a syntax error and a render error on their own slides and renders the others', async () => {
    const store = createDatasetStore();
    const { channel, stage } = await renderDeck(
      [
        { id: 'first', code: ok('First') },
        // Sucrase accepts a duplicate const; the browser would reject the
        // whole deck script.
        {
          id: 'duplicate',
          code: 'const a = 1;\nconst a = 2;\nexport default () => <p>{a}</p>;',
        },
        { id: 'unclosed', code: 'export default () => <div><p>x</div>;' },
        {
          id: 'throws',
          code: "export default function Slide() { throw new Error('boom'); }",
        },
        { id: 'last', code: ok('Last') },
      ],
      store,
    );
    await act(async () => {
      store.receive([]);
      await Promise.resolve();
    });

    expect(stage('first')?.textContent).toBe('First');
    expect(stage('last')?.textContent).toBe('Last');
    expect(stage('duplicate')?.textContent).toContain(
      "Identifier 'a' has already been declared (line 2)",
    );
    expect(stage('unclosed')?.textContent).toContain('Unexpected token');
    expect(stage('throws')?.textContent).toContain('boom');
    const errorsBySlide = new Map(
      channel.postError.mock.calls.map(([message, slideId]) => [
        slideId,
        message,
      ]),
    );
    expect(channel.postError).toHaveBeenCalledTimes(3);
    expect(new Set(errorsBySlide.keys())).toEqual(
      new Set(['duplicate', 'unclosed', 'throws']),
    );
    expect(errorsBySlide.get('throws')).toContain('boom');
    expect(channel.reportReady.mock.calls).toEqual([
      [[], 'first'],
      [[], 'last'],
    ]);
    expect(channel.reportError).not.toHaveBeenCalled();
  });

  it('names the datasets each slide read without rows in that slide’s ready message', async () => {
    const store = createDatasetStore();
    const { channel } = await renderDeck(
      [
        {
          id: 'reads',
          code: "import { useData } from '@ayunis/slides';\nexport default () => <p>{useData('budget').status}</p>;",
        },
        { id: 'plain', code: ok('Plain') },
      ],
      store,
    );
    await act(async () => {
      store.receive([]);
      await Promise.resolve();
    });

    expect(channel.reportReady.mock.calls).toEqual(
      expect.arrayContaining([
        [['budget'], 'reads'],
        [[], 'plain'],
      ]),
    );
  });
});
