import { SetMetadata } from '@nestjs/common';

export const RATE_LIMIT_KEY = 'rateLimit';

export interface RateLimitOptions {
  /**
   * Maximum number of requests allowed
   */
  limit: number;
  /**
   * Time window in milliseconds
   */
  windowMs: number;
  /**
   * Optional custom message when rate limit is exceeded
   */
  message?: string;
  /**
   * Authenticated user quotas fall back to IP for unauthenticated requests.
   * `bearer` keys by the Bearer credential a machine client presents (hashed;
   * checked later by the route's guard), falling back to IP without one.
   */
  keyBy?: 'ip' | 'user' | 'bearer';
}

/**
 * Decorator to apply rate limiting to routes based on IP address. Several
 * limits apply together, each counted on its own, in the given order; a
 * request one limit refuses isn't counted by the ones after it.
 *
 * @param options Rate limiting configuration
 * @example
 * ```typescript
 * @RateLimit({ limit: 100, windowMs: 15 * 60 * 1000 }) // 100 requests per 15 minutes
 * @Get('api-endpoint')
 * async getApiEndpoint() {
 *   // This endpoint is rate limited
 * }
 * ```
 */
export const RateLimit = (
  options: RateLimitOptions | readonly RateLimitOptions[],
) => SetMetadata(RATE_LIMIT_KEY, options);
