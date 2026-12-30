import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { RateLimitExceededError } from 'src/common/errors/rate-limit-exceeded.error';
import { RateLimitGuard } from 'src/common/guards/rate-limit.guard';
import { EnvironmentRunnerController } from './environment-runner.controller';

describe('EnvironmentRunnerController rate limits', () => {
  let guard: RateLimitGuard;

  const openSession = (credential: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          ip: '203.0.113.7',
          socket: { remoteAddress: '203.0.113.7' },
          headers: { authorization: `Bearer ${credential}` },
        }),
      }),
      getHandler: () => EnvironmentRunnerController.prototype.openSession,
      getClass: () => EnvironmentRunnerController,
    }) as unknown as ExecutionContext;

  const attempt = (credential: string): boolean => {
    try {
      return guard.canActivate(openSession(credential));
    } catch (error) {
      if (error instanceof RateLimitExceededError) return false;
      throw error;
    }
  };

  const entries = () =>
    (guard as unknown as { store: Map<string, unknown> }).store.size;

  beforeEach(() => {
    const config = { get: () => true } as unknown as ConfigService;
    guard = new RateLimitGuard(new Reflector(), config);
  });

  it('keeps runners behind one address from using up each other’s open-session attempts', () => {
    for (let i = 0; i < 120; i++) attempt('rathaus');

    expect(attempt('rathaus')).toBe(false);
    expect(attempt('bauamt')).toBe(true);
  });

  // A flood of made-up credentials must not add an entry per request once
  // the address is capped.
  it('stops counting new credentials once the address cap refuses', () => {
    let admitted = 0;
    for (let i = 0; i < 3100; i++) {
      if (attempt(`made-up-${i}`)) admitted++;
    }

    expect(admitted).toBe(3000);
    expect(entries()).toBe(3001);
  });
});
