import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import {
  openSessionRequestSchema,
  parseRunnerRequest,
  pollRequestSchema,
  postMessagesRequestSchema,
  registerRequestSchema,
  type OpenSessionResponse,
  type PollResponse,
  type RegisterResponse,
} from '@ayunis/environment-protocol';
import type { Response } from 'express';
import {
  RateLimit,
  type RateLimitOptions,
} from 'src/common/decorators/rate-limit.decorator';
import { Public } from 'src/common/guards/public.guard';
import { EnvironmentRunner } from 'src/domain/environments/application/decorators/environment-runner.decorator';
import { EnvironmentRunnerGuard } from 'src/domain/environments/application/guards/environment-runner.guard';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';
import { OpenEnvironmentSessionCommand } from 'src/domain/environments/application/use-cases/open-environment-session/open-environment-session.command';
import { OpenEnvironmentSessionUseCase } from 'src/domain/environments/application/use-cases/open-environment-session/open-environment-session.use-case';
import { PollEnvironmentSessionCommand } from 'src/domain/environments/application/use-cases/poll-environment-session/poll-environment-session.command';
import { PollEnvironmentSessionUseCase } from 'src/domain/environments/application/use-cases/poll-environment-session/poll-environment-session.use-case';
import { ReceiveEnvironmentMessagesCommand } from 'src/domain/environments/application/use-cases/receive-environment-messages/receive-environment-messages.command';
import { ReceiveEnvironmentMessagesUseCase } from 'src/domain/environments/application/use-cases/receive-environment-messages/receive-environment-messages.use-case';
import { RegisterEnvironmentRunnerCommand } from 'src/domain/environments/application/use-cases/register-environment-runner/register-environment-runner.command';
import { RegisterEnvironmentRunnerUseCase } from 'src/domain/environments/application/use-cases/register-environment-runner/register-environment-runner.use-case';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
/**
 * A runner retries a failed register or open session with RECONNECT_BACKOFF,
 * whose delay grows to 30 s: about 40 attempts in 15 minutes, for example
 * while the feature is off or Core restarts. Runners of several environments
 * may share one address (NAT, proxy), so the limits per address only cap
 * floods.
 *
 * Registering happens once per runner; the cap leaves room for 25 runners
 * retrying at the same time. Setup tokens can't be guessed, and an attacker
 * would use a new token for every attempt, so a limit per token would add
 * nothing.
 */
const REGISTER_LIMIT: RateLimitOptions = {
  limit: 1000,
  windowMs: FIFTEEN_MINUTES_MS,
};
/**
 * Opening a session counts per presented credential, so runners behind one
 * address don't use up each other's attempts (three times what one retrying
 * runner needs), within a flood cap per address for about 75 retrying
 * runners. The rate limit runs before `EnvironmentRunnerGuard`, so a made-up
 * credential gets its own count and is then refused; the address cap comes
 * first, so once it refuses, made-up credentials aren't counted any more.
 */
const OPEN_SESSION_LIMITS: readonly RateLimitOptions[] = [
  { limit: 3000, windowMs: FIFTEEN_MINUTES_MS },
  { limit: 120, windowMs: FIFTEEN_MINUTES_MS, keyBy: 'bearer' },
];
/**
 * Every runner behind one address shares this, and an active runner polls
 * again after every batch Core sends it, so it only caps floods (about 67
 * requests per second); each request is still authenticated by its credential.
 */
const SESSION_TRAFFIC_LIMIT = { limit: 60_000, windowMs: FIFTEEN_MINUTES_MS };

/**
 * The endpoints of the environment runner protocol (`ENVIRONMENT_RUNNER_PATHS`
 * in `@ayunis/environment-protocol`). Bodies are validated against the
 * protocol's schemas, which also reject unsupported protocol versions, and
 * every error answers with the protocol's `{ code, message }` shape. Not part
 * of the OpenAPI document: the protocol package is the contract.
 */
@ApiExcludeController()
@Public()
@Controller('environment-runner')
export class EnvironmentRunnerController {
  constructor(
    private readonly registerEnvironmentRunnerUseCase: RegisterEnvironmentRunnerUseCase,
    private readonly openEnvironmentSessionUseCase: OpenEnvironmentSessionUseCase,
    private readonly pollEnvironmentSessionUseCase: PollEnvironmentSessionUseCase,
    private readonly receiveEnvironmentMessagesUseCase: ReceiveEnvironmentMessagesUseCase,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.OK)
  @RateLimit(REGISTER_LIMIT)
  async register(@Body() body: unknown): Promise<RegisterResponse> {
    const request = parseBody(registerRequestSchema, body);
    return this.registerEnvironmentRunnerUseCase.execute(
      new RegisterEnvironmentRunnerCommand(request.setupToken),
    );
  }

  @Post('sessions')
  @HttpCode(HttpStatus.OK)
  @UseGuards(EnvironmentRunnerGuard)
  @RateLimit(OPEN_SESSION_LIMITS)
  async openSession(
    @EnvironmentRunner() runner: RunnerCredential,
    @Body() body: unknown,
  ): Promise<OpenSessionResponse> {
    const request = parseBody(openSessionRequestSchema, body);
    const sessionId = await this.openEnvironmentSessionUseCase.execute(
      new OpenEnvironmentSessionCommand(runner, request.manifest),
    );
    return { sessionId };
  }

  @Post('sessions/:sessionId/poll')
  @HttpCode(HttpStatus.OK)
  @UseGuards(EnvironmentRunnerGuard)
  @RateLimit(SESSION_TRAFFIC_LIMIT)
  async poll(
    @EnvironmentRunner() runner: RunnerCredential,
    @Param('sessionId') sessionId: string,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<PollResponse> {
    const request = parseBody(pollRequestSchema, body);
    const runnerGone = new AbortController();
    response.on('close', () => {
      if (!response.writableFinished) runnerGone.abort();
    });
    return this.pollEnvironmentSessionUseCase.execute(
      new PollEnvironmentSessionCommand(
        runner,
        sessionId,
        request,
        runnerGone.signal,
      ),
    );
  }

  @Post('sessions/:sessionId/messages')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(EnvironmentRunnerGuard)
  @RateLimit(SESSION_TRAFFIC_LIMIT)
  async postMessages(
    @EnvironmentRunner() runner: RunnerCredential,
    @Param('sessionId') sessionId: string,
    @Body() body: unknown,
  ): Promise<void> {
    const request = parseBody(postMessagesRequestSchema, body);
    await this.receiveEnvironmentMessagesUseCase.execute(
      new ReceiveEnvironmentMessagesCommand(runner, sessionId, request),
    );
  }
}

function parseBody<T>(
  schema: Parameters<typeof parseRunnerRequest<T>>[0],
  body: unknown,
): T {
  const result = parseRunnerRequest(schema, body);
  if (!result.success) throw new HttpException(result.error, result.status);
  return result.data;
}
