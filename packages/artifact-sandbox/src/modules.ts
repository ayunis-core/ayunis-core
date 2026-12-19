export type Require = (name: string) => unknown;

export function createRequire(
  modules: Readonly<Record<string, unknown>>,
): Require {
  const allowed = Object.keys(modules);
  return (name) => {
    if (Object.hasOwn(modules, name)) return modules[name];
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
