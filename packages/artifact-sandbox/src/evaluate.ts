import { allowOnlyInlineScript } from './lock-scripts';
import type { Require } from './modules';

export interface EvaluatedModule {
  readonly exports: Record<string, unknown>;
  /** The top-level `App`, if the code declares one. */
  readonly app: unknown;
}

export type ModuleFactory = (
  require: Require,
  module: { exports: Record<string, unknown> },
  exports: Record<string, unknown>,
  React: unknown,
) => unknown;

const FACTORY_HOOK = '__ayunisSandboxModule';

/**
 * The module's code as a function expression. Line N of the code is line
 * N + 1 of the expression.
 */
export function moduleFactory(code: string): string {
  return `function (require, module, exports, React) {\n${code}\n;return typeof App === "undefined" ? undefined : App;\n}`;
}

/**
 * Runs `window.<hook>(<payload>)` through an inline `<script>` so the sandbox
 * policy needs no `'unsafe-eval'`, and returns what the script handed to the
 * one-shot hook. A syntax error never calls the hook and is picked up from
 * the window's error event, which fires synchronously.
 */
async function loadScript<T>(payload: string): Promise<T> {
  const scriptText = `window.${FACTORY_HOOK}(${payload});`;
  await allowOnlyInlineScript(scriptText);
  let received: { value: T } | undefined;
  let scriptError: Error | undefined;
  const onError = (event: ErrorEvent) => {
    scriptError =
      event.error instanceof Error ? event.error : new Error(event.message);
    event.stopImmediatePropagation();
  };
  Object.defineProperty(window, FACTORY_HOOK, {
    configurable: true,
    value: (value: T) => {
      received ??= { value };
    },
  });
  window.addEventListener('error', onError, true);
  const script = document.createElement('script');
  script.textContent = scriptText;
  try {
    document.head.appendChild(script);
  } finally {
    window.removeEventListener('error', onError, true);
    Reflect.deleteProperty(window, FACTORY_HOOK);
    script.remove();
  }
  if (!received) {
    throw scriptError ?? new Error('The artifact code could not be loaded.');
  }
  return received.value;
}

export type Scope = { readonly require: Require; readonly React: unknown };

function run(factory: ModuleFactory, scope: Scope): EvaluatedModule {
  const module: { exports: Record<string, unknown> } = { exports: {} };
  const app = factory(scope.require, module, module.exports, scope.React);
  return { exports: module.exports, app };
}

export async function evaluateModule(
  code: string,
  scope: Scope,
): Promise<EvaluatedModule> {
  return run(await loadScript<ModuleFactory>(moduleFactory(code)), scope);
}

/** The factories as one array literal, so one script can hand them all over. */
export function factoryList(factories: readonly string[]): string {
  return `[\n${factories.join(',\n')}\n]`;
}

/** Runs each module on its own: one that throws doesn't stop the others. */
export function runFactories(
  factories: readonly ModuleFactory[],
  scope: Scope,
): (EvaluatedModule | Error)[] {
  return factories.map((factory) => {
    try {
      return run(factory, scope);
    } catch (error) {
      return error instanceof Error ? error : new Error(String(error));
    }
  });
}

/**
 * Runs several modules from one script, since the sandbox lets only one
 * inline script run. Each factory must already be valid syntax: one syntax
 * error stops the whole script.
 */
export async function evaluateModules(
  factories: readonly string[],
  scope: Scope,
): Promise<(EvaluatedModule | Error)[]> {
  const loaded = await loadScript<ModuleFactory[]>(factoryList(factories));
  return runFactories(loaded, scope);
}
