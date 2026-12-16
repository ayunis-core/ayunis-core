import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { compileModule } from './compile';
import { resolveComponent } from './component';
import { LIBRARIES } from './libraries';
import { createRequire } from './modules';
import { REFERENCE_EXAMPLES, type AllowedModule } from './reference';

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

describe.each(Object.entries(REFERENCE_EXAMPLES))(
  'the %s example',
  (_name, source) => {
    it('imports only names the sandbox modules export', () => {
      const missing = namedImports(source).filter(
        ({ module, name }) =>
          !Object.hasOwn(LIBRARIES, module) ||
          !Object.hasOwn(LIBRARIES[module as AllowedModule], name),
      );

      expect(missing).toEqual([]);
    });

    it('compiles and renders without an error', async () => {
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

      expect(errors).toEqual([]);
      expect(container.textContent).not.toBe('');
      act(() => root.unmount());
    });
  },
);
