export type Require = (name: string) => unknown;

const NO_EXPORTS = Object.freeze({ __esModule: true });

export function createRequire(
  modules: Readonly<Record<string, unknown>>,
): Require {
  const allowed = Object.keys(modules);
  // The runtime already loads the libraries' CSS, so a stylesheet import
  // such as '@xyflow/react/dist/style.css' only needs to resolve.
  const isLoadedStylesheet = (name: string) =>
    name.endsWith('.css') &&
    allowed.some((module) => name.startsWith(`${module}/`));
  return (name) => {
    if (Object.hasOwn(modules, name)) return modules[name];
    if (isLoadedStylesheet(name)) return NO_EXPORTS;
    throw new Error(
      `Cannot import "${name}". Only these modules are available: ${allowed.join(', ')}.`,
    );
  };
}

/** Shapes a namespace so both default and named imports of it resolve. */
export function asEsModule(
  namespace: object,
): Readonly<Record<string, unknown>> {
  return Object.freeze({ ...namespace, default: namespace, __esModule: true });
}
