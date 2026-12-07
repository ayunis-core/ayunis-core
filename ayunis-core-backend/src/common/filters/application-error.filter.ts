import { Catch, ArgumentsHost, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Request, Response } from 'express';
import { ApplicationError } from 'src/common/errors/base.error';
import { isPostgresConnectivityError } from 'src/common/errors/database-unavailable-error.classifier';
import { reportUnexpectedError } from 'src/common/errors/report-unexpected-error.helper';
import { ServiceUnavailableError } from 'src/common/errors/service-unavailable.error';

/**
 * Global exception filter that:
 * 1. Converts domain-specific ApplicationErrors to proper HTTP responses
 * 2. Delegates all other exceptions to NestJS's BaseExceptionFilter
 * 3. Reports unexpected errors to AppSignal via setError(). 4xx errors
 *    (ApplicationErrors and HttpExceptions alike) count as expected client
 *    errors and are not reported — they are already captured in structured
 *    logs.
 * 4. Turns a Postgres connectivity failure that no boundary classified into
 *    ServiceUnavailableError, so one outage is one 503 error type instead of
 *    a differently named 500 per module.
 *
 * Must be registered via APP_FILTER (DI-based) so that BaseExceptionFilter
 * receives the HTTP adapter reference it needs.
 */
@Catch()
export class ApplicationErrorFilter extends BaseExceptionFilter {
  catch(thrown: unknown, host: ArgumentsHost) {
    const exception = asServiceUnavailable(thrown);
    reportUnexpectedError(exception);

    if (exception instanceof ApplicationError) {
      this.handleApplicationError(exception, host);
      return;
    }

    // HttpExceptions, raw Errors, and anything else — delegate to NestJS defaults
    super.catch(exception, host);
  }

  private handleApplicationError(
    exception: ApplicationError,
    host: ArgumentsHost,
  ): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status = exception.toHttpException().getStatus();

    response.status(status).json({
      ...exception.toClientResponse(),
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}

function asServiceUnavailable(exception: unknown): unknown {
  if (isClientError(exception) || !isPostgresConnectivityError(exception)) {
    return exception;
  }
  if (exception instanceof ServiceUnavailableError) {
    return exception;
  }
  return new ServiceUnavailableError(
    exception instanceof Error ? exception : new Error(String(exception)),
  );
}

function isClientError(exception: unknown): boolean {
  if (exception instanceof ApplicationError) {
    return exception.statusCode < 500;
  }
  return exception instanceof HttpException && exception.getStatus() < 500;
}
