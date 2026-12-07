import { InternalServerErrorException } from '@nestjs/common';
import { setError } from '@appsignal/nodejs';
import type { ArgumentsHost } from '@nestjs/common';
import { ApplicationError } from 'src/common/errors/base.error';
import { ServiceUnavailableError } from 'src/common/errors/service-unavailable.error';
import { ApplicationErrorFilter } from './application-error.filter';

jest.mock('@appsignal/nodejs', () => ({ setError: jest.fn() }));

class LeakyServerError extends ApplicationError {
  constructor() {
    super('database password rejected', 'LEAKY_SERVER_ERROR', 500, {
      connectionString: 'postgres://user:secret@database/internal',
    });
  }

  override toHttpException() {
    return new InternalServerErrorException({
      code: this.code,
      message: this.message,
      metadata: this.metadata,
    });
  }
}

describe('ApplicationErrorFilter', () => {
  it('uses the safe client response for server errors', () => {
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({ url: '/api/models' }),
      }),
    } as unknown as ArgumentsHost;

    new ApplicationErrorFilter().catch(new LeakyServerError(), host);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      code: 'LEAKY_SERVER_ERROR',
      message: 'Internal server error',
      timestamp: expect.any(String),
      path: '/api/models',
    });
  });

  it('renders database outages as a 503 response with a stable code', () => {
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({ url: '/api/auth/login' }),
      }),
    } as unknown as ArgumentsHost;

    new ApplicationErrorFilter().catch(
      new ServiceUnavailableError(
        Object.assign(new Error('database is in recovery mode'), {
          code: '57P03',
        }),
      ),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(503);
    expect(response.json).toHaveBeenCalledWith({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Internal server error',
      timestamp: expect.any(String),
      path: '/api/auth/login',
    });
  });

  describe('Postgres connectivity failures at boundaries that did not classify them', () => {
    class UnexpectedModuleError extends ApplicationError {
      constructor(error: unknown) {
        super('Unexpected error occurred', 'UNEXPECTED_MODULE_ERROR', 500, {
          error,
        });
      }
    }

    function catchWithFilter(exception: unknown) {
      const response = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      };
      const host = {
        switchToHttp: () => ({
          getResponse: () => response,
          getRequest: () => ({ url: '/api/teams/me' }),
        }),
      } as unknown as ArgumentsHost;
      new ApplicationErrorFilter().catch(exception, host);
      return response;
    }

    const poolTimeout = () =>
      new Error('timeout exceeded when trying to connect');
    const shuttingDown = () =>
      Object.assign(new Error('the database system is shutting down'), {
        code: '57P03',
      });

    beforeEach(() => jest.mocked(setError).mockClear());

    it.each([
      [
        'a module error wrapping a pool timeout',
        () => new UnexpectedModuleError(poolTimeout()),
      ],
      ['a raw pool timeout', poolTimeout],
      ['a raw Postgres shutdown error', shuttingDown],
    ])('answers %s with 503 and reports one error type', (_name, build) => {
      const response = catchWithFilter(build());

      expect(response.status).toHaveBeenCalledWith(503);
      expect(response.json).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'SERVICE_UNAVAILABLE' }),
      );
      expect(setError).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'SERVICE_UNAVAILABLE' }),
      );
    });

    it('keeps a statement timeout as the module error', () => {
      const response = catchWithFilter(
        new UnexpectedModuleError(
          Object.assign(new Error('canceling statement'), { code: '57014' }),
        ),
      );

      expect(response.status).toHaveBeenCalledWith(500);
      expect(response.json).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'UNEXPECTED_MODULE_ERROR' }),
      );
    });

    it('keeps a refused connection as the module error, since it may come from another service', () => {
      const response = catchWithFilter(
        new UnexpectedModuleError(
          Object.assign(new Error('connect ECONNREFUSED'), {
            code: 'ECONNREFUSED',
          }),
        ),
      );

      expect(response.status).toHaveBeenCalledWith(500);
    });

    it('leaves client errors alone', () => {
      class NotFoundModuleError extends ApplicationError {
        constructor() {
          super('Not found', 'MODULE_NOT_FOUND', 404, {
            error: shuttingDown(),
          });
        }
      }

      const response = catchWithFilter(new NotFoundModuleError());

      expect(response.status).toHaveBeenCalledWith(404);
      expect(setError).not.toHaveBeenCalled();
    });
  });
});
