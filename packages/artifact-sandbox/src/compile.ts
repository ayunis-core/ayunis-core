import { transform } from 'sucrase';

/**
 * Turns the artifact's JSX module into CommonJS-style code that reads its
 * imports through `require` and writes its exports to `exports`. Without an
 * import of React, JSX falls back to the `React` in scope.
 */
export function compileModule(source: string): string {
  return transform(source, {
    transforms: ['jsx', 'imports'],
    jsxRuntime: 'classic',
    production: true,
  }).code;
}
