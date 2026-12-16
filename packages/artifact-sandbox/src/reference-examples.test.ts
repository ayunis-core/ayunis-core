import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { compileModule } from './compile';
import { datasetStore } from './data/store';
import { resolveComponent } from './component';
import { LIBRARIES } from './libraries';
import { createRequire } from './modules';
import {
  REFERENCE_EXAMPLES,
  type AllowedModule,
  type ReferenceExample,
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

// jsdom lays nothing out; recharts and React Flow only need these to exist.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.DOMMatrixReadOnly ??= class {
    m22 = 1;
  } as unknown as typeof DOMMatrixReadOnly;
});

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

function deliver({ datasets }: ReferenceExample, available: boolean): void {
  datasetStore.receive(
    datasets.map(({ name, columns, rows }) =>
      available
        ? { name, status: 'available', columns, rows }
        : { name, status: 'unavailable', columns: null, rows: null },
    ),
  );
}

describe.each(Object.entries(REFERENCE_EXAMPLES))(
  'the %s example',
  (_name, example) => {
    it('imports only names the sandbox modules export', () => {
      const missing = namedImports(example.source).filter(
        ({ module, name }) =>
          !Object.hasOwn(LIBRARIES, module) ||
          !Object.hasOwn(LIBRARIES[module as AllowedModule], name),
      );

      expect(missing).toEqual([]);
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
