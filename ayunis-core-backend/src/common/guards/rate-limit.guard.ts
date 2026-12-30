import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import {
  RATE_LIMIT_KEY,
  RateLimitOptions,
} from 'src/common/decorators/rate-limit.decorator';
import { RateLimitExceededError } from 'src/common/errors/rate-limit-exceeded.error';
import { getClientIp } from 'src/common/util/ip.util';

type RateLimitedRequest = Request & {
  user?: { id: string; orgId: string };
};

const BEARER_HEADER = /^Bearer (\S+)$/i;

interface Attempt {
  readonly request: RateLimitedRequest;
  readonly clientIp: string | null;
  readonly route: string;
  readonly now: number;
}

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);

  private readonly store = new Map<string, RateLimitRecord>();
  private cleanupCounter = 0;

  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    this.logger.debug('Rate limit guard canActivate');
    const isProduction = this.configService.get<boolean>('app.isProduction');
    if (!isProduction) {
      return true;
    }

    const configured = this.reflector.getAllAndOverride<
      RateLimitOptions | readonly RateLimitOptions[] | undefined
    >(RATE_LIMIT_KEY, [context.getHandler(), context.getClass()]);

    if (!configured) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RateLimitedRequest>();
    const attempt: Attempt = {
      request,
      clientIp: getClientIp(request),
      route: `${context.getClass().name}:${context.getHandler().name}`,
      now: Date.now(),
    };

    // Clean up expired entries periodically
    this.cleanupExpiredEntries(attempt.now);

    const limits = Array.isArray(configured) ? configured : [configured];
    return limits.every((rateLimitOptions: RateLimitOptions, index: number) =>
      this.withinLimit(attempt, rateLimitOptions, index),
    );
  }

  private withinLimit(
    attempt: Attempt,
    rateLimitOptions: RateLimitOptions,
    index: number,
  ): boolean {
    const identity = this.getIdentity(
      attempt.request,
      rateLimitOptions,
      attempt.clientIp,
    );

    if (!identity) {
      this.logger.warn('Unable to determine client IP address');
      return true; // Allow request if IP cannot be determined
    }

    const key = `${identity}:${attempt.route}:${index}`;
    return this.consumeQuota(key, identity, rateLimitOptions, attempt.now);
  }

  private getIdentity(
    request: RateLimitedRequest,
    options: RateLimitOptions,
    clientIp: string | null,
  ): string | undefined {
    const user = request.user;
    if (options.keyBy === 'user' && user?.id && user.orgId) {
      return `user:${user.orgId}:${user.id}`;
    }
    const bearer = BEARER_HEADER.exec(request.headers.authorization ?? '')?.[1];
    if (options.keyBy === 'bearer' && bearer) {
      return `bearer:${createHash('sha256').update(bearer).digest('hex')}`;
    }
    return clientIp ? `ip:${clientIp}` : undefined;
  }

  /**
   * Track the request against its window record; throws once the limit
   * within the window is exhausted.
   */
  private consumeQuota(
    key: string,
    identity: string,
    rateLimitOptions: RateLimitOptions,
    now: number,
  ): boolean {
    let record = this.store.get(key);

    if (!record || now > record.resetTime) {
      // Create new record or reset expired record
      record = {
        count: 1,
        resetTime: now + rateLimitOptions.windowMs,
      };
      this.store.set(key, record);

      this.logger.debug(
        {
          identity,
          key,
          count: record.count,
          limit: rateLimitOptions.limit,
          resetTime: new Date(record.resetTime).toISOString(),
        },
        'Rate limit: new window started',
      );

      return true;
    }

    // Increment counter
    record.count++;

    if (record.count > rateLimitOptions.limit) {
      this.throwLimitExceeded(key, identity, rateLimitOptions, record, now);
    }

    this.logger.debug(
      {
        identity,
        key,
        count: record.count,
        limit: rateLimitOptions.limit,
        remaining: rateLimitOptions.limit - record.count,
      },
      'Rate limit: request allowed',
    );

    return true;
  }

  private throwLimitExceeded(
    key: string,
    identity: string,
    rateLimitOptions: RateLimitOptions,
    record: RateLimitRecord,
    now: number,
  ): never {
    const timeToReset = record.resetTime - now;

    this.logger.warn(
      {
        identity,
        key,
        count: record.count,
        limit: rateLimitOptions.limit,
        timeToResetMs: timeToReset,
      },
      'Rate limit exceeded',
    );

    throw new RateLimitExceededError(
      rateLimitOptions.message ||
        `Rate limit exceeded. Try again in ${Math.ceil(timeToReset / 1000)} seconds.`,
      {
        identity,
        limit: rateLimitOptions.limit,
        windowMs: rateLimitOptions.windowMs,
        retryAfter: Math.ceil(timeToReset / 1000),
      },
    );
  }

  /**
   * Clean up expired entries to prevent memory leaks
   */
  private cleanupExpiredEntries(now: number): void {
    // Only cleanup every 1000 requests to avoid performance impact
    this.cleanupCounter = (this.cleanupCounter + 1) % 1000;
    if (this.cleanupCounter === 0) {
      const expiredKeys: string[] = [];

      for (const [key, record] of this.store.entries()) {
        if (now > record.resetTime) {
          expiredKeys.push(key);
        }
      }

      expiredKeys.forEach((key) => this.store.delete(key));

      if (expiredKeys.length > 0) {
        this.logger.debug(
          `Cleaned up ${expiredKeys.length} expired rate limit entries`,
        );
      }
    }
  }
}
