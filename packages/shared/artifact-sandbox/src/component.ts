import type { ComponentType } from 'react';

function isComponent(value: unknown): value is ComponentType {
  if (typeof value === 'function') return true;
  // memo() and forwardRef() return objects React can render as a type.
  return typeof value === 'object' && value !== null && '$$typeof' in value;
}

/** `export default` wins; a top-level `App` keeps older artifacts working. */
export function resolveComponent(
  exports: Readonly<Record<string, unknown>>,
  app: unknown,
): ComponentType {
  const candidate = exports.default ?? app;
  if (isComponent(candidate)) return candidate;
  throw new Error(
    'Nothing to render. Add `export default function App() { … }` or define a function named App.',
  );
}
