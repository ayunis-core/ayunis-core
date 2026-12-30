const GONE_STATUSES = new Set([404, 410]);

/**
 * Whether an HTTP error status shows that a page or PDF no longer exists.
 * Synced documents are removed on this answer, so every other status counts
 * as passing: a WAF or rate limiter blocking the crawler removes nothing.
 */
export function isGoneStatus(status: number): boolean {
  return GONE_STATUSES.has(status);
}
