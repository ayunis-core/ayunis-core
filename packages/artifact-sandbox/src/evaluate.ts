import { allowOnlyInlineScript } from './lock-scripts';
import type { Require } from './modules';

export interface EvaluatedModule {
  readonly exports: Record<string, unknown>;
  /** The top-level `App`, if the code declares one. */
  readonly app: unknown;
}

type ModuleFactory = (
  require: Require,
  module: { exports: Record<string, unknown> },
  exports: Record<string, unknown>,
  React: unknown,
) => unknown;

const FACTORY_HOOK = '__ayunisSandboxModule';

function wrapModule(code: string): string {
  return `window.${FACTORY_HOOK}(function (require, module, exports, React) {\n${code}\n;return typeof App === "undefined" ? undefined : App;\n});`;
}

/**
 * Runs the wrapped code through an inline `<script>` so the sandbox policy
 * needs no `'unsafe-eval'`. The script hands its factory to a one-shot hook;
 * a syntax error never calls the hook and is picked up from the window's
 * error event, which fires synchronously.
 */
function loadFactory(scriptText: string): ModuleFactory {
  let factory: ModuleFactory | undefined;
  let scriptError: Error | undefined;
  const onError = (event: ErrorEvent) => {
    scriptError =
      event.error instanceof Error ? event.error : new Error(event.message);
    event.stopImmediatePropagation();
  };
  Object.defineProperty(window, FACTORY_HOOK, {
    configurable: true,
    value: (received: ModuleFactory) => {
      factory ??= received;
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
  if (!factory) {
    throw scriptError ?? new Error('The artifact code could not be loaded.');
  }
  return factory;
}

export async function evaluateModule(
  code: string,
  scope: { readonly require: Require; readonly React: unknown },
): Promise<EvaluatedModule> {
  const scriptText = wrapModule(code);
  await allowOnlyInlineScript(scriptText);
  const factory = loadFactory(scriptText);
  const module: { exports: Record<string, unknown> } = { exports: {} };
  const app = factory(scope.require, module, module.exports, scope.React);
  return { exports: module.exports, app };
}
