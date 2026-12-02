/**
 * class-transformer `@Transform` helper that trims strings and maps a blank
 * result to `undefined`, so pasted free-text terms like ` jane@example.com `
 * match and a whitespace-only term behaves as if it were omitted.
 */
export function trimToUndefined({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() || undefined : value;
}
