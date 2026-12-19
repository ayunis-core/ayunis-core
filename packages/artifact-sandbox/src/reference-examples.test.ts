import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { compileModule } from './compile';
import { createDatasetStore, datasetStore } from './data/store';
import { resolveComponent } from './component';
import { installLayoutStubs, renderDeck } from './deck/test-support';
import { DECK_LIBRARIES, LIBRARIES } from './libraries';
import { createRequire } from './modules';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from './protocol';
import {
  DECK_EXAMPLE,
  REFERENCE_EXAMPLES,
  type ReferenceDataset,
} from './reference';

const NAMED_IMPORT = /import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g;

function namedImports(source: string): { module: string; name: string }[] {
  return [...source.matchAll(NAMED_IMPORT)].flatMap(([, names, module]) =>
    names
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({ module, name })),
  );
}

/**
 * The same factory the runtime's inline script hands over. jsdom runs inline
 * scripts in another global than the test's, so the factory is built here.
 */
function evaluate(source: string): React.ComponentType {
  const code = compileModule(source);
  const module = { exports: {} as Record<string, unknown> };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, sonarjs/code-eval -- test-only stand-in for the inline script
  const factory = new Function(
    'require',
    'module',
    'exports',
    'React',
    `${code}\n;return typeof App === "undefined" ? undefined : App;`,
  ) as (...args: unknown[]) => unknown;
  const app = factory(createRequire(LIBRARIES), module, module.exports, React);
  return resolveComponent(module.exports, app);
}

/** The names a source imports that its modules don't export. */
function missingImports(
  source: string,
  libraries: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
) {
  return namedImports(source).filter(
    ({ module, name }) =>
      !Object.hasOwn(libraries, module) ||
      !Object.hasOwn(libraries[module], name),
  );
}

beforeAll(installLayoutStubs);

afterEach(() => {
  document.body.innerHTML = '';
});

async function render(source: string) {
  const errors: unknown[] = [];
  const component = evaluate(source);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container, {
    onUncaughtError: (error) => errors.push(error),
    onCaughtError: (error) => errors.push(error),
  });
  await act(async () => {
    root.render(React.createElement(component));
    await Promise.resolve();
  });
  return { errors, container, unmount: () => act(() => root.unmount()) };
}

function datasetsAs(datasets: readonly ReferenceDataset[], available: boolean) {
  return datasets.map(({ name, columns, rows }) =>
    available
      ? { name, status: 'available' as const, columns, rows }
      : { name, status: 'unavailable' as const, columns: null, rows: null },
  );
}

function deliver(
  { datasets }: { datasets: readonly ReferenceDataset[] },
  available: boolean,
): void {
  datasetStore.receive(datasetsAs(datasets, available));
}

describe.each(Object.entries(REFERENCE_EXAMPLES))(
  'the %s example',
  (_name, example) => {
    it('imports only names the sandbox modules export', () => {
      expect(missingImports(example.source, LIBRARIES)).toEqual([]);
    });

    it('compiles and renders its data without an error', async () => {
      deliver(example, true);
      const { errors, container, unmount } = await render(example.source);

      expect(errors).toEqual([]);
      expect(container.textContent).not.toBe('');
      expect(container.querySelector('[data-testid^="jsx-data-"]')).toBeNull();
      unmount();
    });

    it('shows placeholders instead of crashing when its datasets are unavailable', async () => {
      deliver(example, false);
      const { errors, container, unmount } = await render(example.source);

      expect(errors).toEqual([]);
      expect(container.textContent).not.toBe('');
      expect(
        container.querySelectorAll('[data-testid="jsx-data-unavailable"]'),
      ).toHaveLength(example.datasets.length === 0 ? 0 : 3);
      unmount();
    });
  },
);

describe('the example deck', () => {
  it.each(DECK_EXAMPLE.slides)(
    'imports only names the slide modules export on slide $id',
    ({ code }) => {
      expect(missingImports(code, DECK_LIBRARIES)).toEqual([]);
    },
  );

  async function renderExampleDeck(available: boolean) {
    const store = createDatasetStore();
    const deck = await renderDeck(DECK_EXAMPLE.slides, store);
    await act(async () => {
      store.receive(datasetsAs(DECK_EXAMPLE.datasets, available));
      await Promise.resolve();
    });
    return deck;
  }

  it('renders every slide in deck mode on a 1280 × 720 stage without an error', async () => {
    const { channel, container, stage } = await renderExampleDeck(true);

    for (const { id } of DECK_EXAMPLE.slides) {
      expect(stage(id)?.style.width).toBe(`${SLIDE_WIDTH}px`);
      expect(stage(id)?.style.height).toBe(`${SLIDE_HEIGHT}px`);
      expect(stage(id)?.textContent).not.toBe('');
    }
    expect(container.querySelector('[data-testid="slide-error"]')).toBeNull();
    expect(channel.postError).not.toHaveBeenCalled();
    expect(channel.reportReady.mock.calls.map(([, id]) => id)).toEqual(
      DECK_EXAMPLE.slides.map(({ id }) => id),
    );
  });

  it('shows a placeholder instead of the chart when its dataset is unavailable', async () => {
    const { channel, container } = await renderExampleDeck(false);

    expect(
      container.querySelectorAll('[data-testid="jsx-data-unavailable"]'),
    ).toHaveLength(DECK_EXAMPLE.datasets.length);
    expect(channel.postError).not.toHaveBeenCalled();
  });
});
