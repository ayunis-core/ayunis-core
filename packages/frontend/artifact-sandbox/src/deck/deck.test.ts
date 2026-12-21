import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createDatasetStore } from '../data/store';
import { createImageStore } from '../images/store';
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
      [{ datasets: [], images: [] }, 'first'],
      [{ datasets: [], images: [] }, 'last'],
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
        [{ datasets: ['budget'], images: [] }, 'reads'],
        [{ datasets: [], images: [] }, 'plain'],
      ]),
    );
  });

  describe('images', () => {
    const PNG = 'data:image/png;base64,iVBORw0KGgo=';
    const pictureSlide = (names: string[]) =>
      `import { SlideImage } from '@ayunis/slides';\nexport default () => <div>${names
        .map((name) => `<SlideImage name="${name}" width={400} height={300} />`)
        .join('')}</div>;`;

    it('shows a bound image and names the images a slide has none of in its ready message', async () => {
      const store = createDatasetStore();
      const images = createImageStore();
      const { channel, stage } = await renderDeck(
        [{ id: 'rathaus', code: pictureSlide(['rathaus', 'fehlt']) }],
        store,
        undefined,
        images,
      );
      await act(async () => {
        store.receive([]);
        images.receive([{ name: 'rathaus', src: PNG }]);
        await Promise.resolve();
      });

      const shown = stage('rathaus')?.querySelector('img');
      expect(shown?.getAttribute('src')).toBe(PNG);
      expect(
        stage('rathaus')?.querySelector(
          '[data-slide-image="fehlt"][data-slide-image-missing]',
        ),
      ).not.toBeNull();
      expect(channel.reportReady.mock.calls).toEqual([
        [{ datasets: [], images: ['fehlt'] }, 'rathaus'],
      ]);
    });

    it('reports a slide ready only once its images arrived, so a check never captures it without them', async () => {
      const store = createDatasetStore();
      const images = createImageStore();
      const { channel, stage } = await renderDeck(
        [{ id: 'rathaus', code: pictureSlide(['rathaus']) }],
        store,
        undefined,
        images,
      );
      await act(async () => {
        store.receive([]);
        await Promise.resolve();
      });

      expect(channel.reportReady).not.toHaveBeenCalled();
      expect(stage('rathaus')?.querySelector('img')).toBeNull();

      await act(async () => {
        images.receive([{ name: 'rathaus', src: PNG }]);
        await Promise.resolve();
      });

      expect(channel.reportReady.mock.calls).toEqual([
        [{ datasets: [], images: [] }, 'rathaus'],
      ]);
      expect(stage('rathaus')?.querySelector('img')).not.toBeNull();
    });
  });
});
