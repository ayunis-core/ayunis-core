export const CONTEXT_PAGE_SIZE = 20;

export function contextPageCount(
  pagination: { total?: number } | undefined,
): number {
  if (!pagination) return 0;
  // Even an empty result needs a way back to page one from a stale page.
  return Math.max(1, Math.ceil((pagination.total ?? 0) / CONTEXT_PAGE_SIZE));
}
