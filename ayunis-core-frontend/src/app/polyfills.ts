// Tiptap calls findLast on every editor transaction. Browsers without it
// (Firefox < 104) still load the app behind the outdated-browser banner
// (AYC-1597), and without this every editor command throws (AYC-2314).
// Listed in package.json `sideEffects`, or the build drops the bare import.
// Not Object.hasOwn: browsers without findLast can lack hasOwn as well.
if (!Reflect.has(Array.prototype, 'findLast')) {
  Object.defineProperty(Array.prototype, 'findLast', {
    configurable: true,
    writable: true,
    value: function findLast<T>(
      this: T[],
      predicate: (value: T, index: number, array: T[]) => unknown,
      thisArg?: unknown,
    ): T | undefined {
      for (let index = this.length - 1; index >= 0; index--) {
        const value = this[index];
        if (predicate.call(thisArg, value, index, this)) return value;
      }
      return undefined;
    },
  });
}

export {};
