// Load environment variables first (.env.dev overrides .env when present)
// AppSignal is initialized even earlier, via --require ./appsignal.cjs (see
// the start scripts / Dockerfile CMD), so its OpenTelemetry instrumentation
// patches core modules before anything below is imported.
import './config/env';
// Crash handlers - self-register on import; must run before the AppModule
// import evaluates the whole application graph
import './common/process/process-crash-handlers';
import { createEmbeddedApiDocument } from 'src/app/presenters/http/embedded-api-document';
// Utils
import 'reflect-metadata';
import type { Server } from 'http';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, BadRequestException, Logger } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TrustProxy } from 'src/config/trust-proxy';

import { AppModule } from './app/app.module';
import { METRICS_PATH } from './integrations/metrics/metrics.constants';
import { parsePositiveIntWithDefault } from './common/util/number.util';
import { startBackendProcessHeartbeat } from './common/process/backend-process-heartbeat';
import { startMajorGcHeapRecorder } from './common/process/major-gc-heap-recorder';
import { installNestLogger } from './common/logger/install-nest-logger';
import { installHttp1GlobalDispatcher } from './common/http/http1-global-dispatcher';
import {
  jsonBodyParser,
  urlencodedBodyParser,
} from 'src/common/middleware/body-parser.middleware';

// bufferLogs replays boot logs with the flush time, so durations are measured
// here and logged once the app listens (AYC-1186: ~20s deploy boots).
const modulesLoadedMs = performance.now();

class Bootstrap {
  private static readonly PORT = process.env.PORT ?? 3000;
  private static readonly DEFAULT_BODY_LIMIT = '5mb';

  public static async start() {
    installHttp1GlobalDispatcher();
    const createStartedMs = performance.now();
    const app = await NestFactory.create<NestExpressApplication>(AppModule, {
      bufferLogs: true,
      // Register parsers explicitly so malformed JSON is tagged before instrumentation.
      bodyParser: false,
    });
    const createdMs = performance.now();
    installNestLogger(app);

    this.configureApp(app);
    this.configureHttpTimeouts(app);
    await app.listen(this.PORT);
    const listeningMs = performance.now();
    startBackendProcessHeartbeat();
    startMajorGcHeapRecorder();

    Logger.log(`🚀 Application is running on http://localhost:${this.PORT}`);
    new Logger(Bootstrap.name).log(
      {
        moduleLoadMs: Math.round(modulesLoadedMs),
        nestCreateMs: Math.round(createdMs - createStartedMs),
        initAndListenMs: Math.round(listeningMs - createdMs),
        totalMs: Math.round(listeningMs),
      },
      'Startup timing',
    );
  }

  /**
   * Both timeouts must exceed the fronting proxy's idle timeout: when Node
   * closes a keep-alive socket first, the proxy can dispatch a request onto
   * the just-closed socket and surface an intermittent 502. Configured
   * before listen() so no socket is ever accepted under Node's 5s default.
   */
  private static configureHttpTimeouts(
    app: Awaited<ReturnType<typeof NestFactory.create>>,
  ) {
    const server = app.getHttpServer() as Server;
    const keepAliveTimeout = parsePositiveIntWithDefault(
      process.env.HTTP_KEEP_ALIVE_TIMEOUT_MS,
      65_000,
    );
    server.keepAliveTimeout = keepAliveTimeout;
    server.headersTimeout = keepAliveTimeout + 1_000;
  }

  /**
   * Express defaults to a 100kb body limit, which rejects legitimate
   * OpenAI-compatible requests carrying long conversation histories and makes
   * the 512k artifact content cap unreachable — body-parser fails before any
   * validation runs (AYC-553). Nest's own parsers are disabled so ours can
   * classify malformed and undecodable client bodies for AppSignal
   * (AYC-1226, AYC-2245).
   */
  private static configureBodyParsers(app: NestExpressApplication) {
    const limit = process.env.HTTP_BODY_LIMIT ?? this.DEFAULT_BODY_LIMIT;
    app.use(jsonBodyParser({ limit }));
    app.use(urlencodedBodyParser({ limit, extended: true }));
  }

  private static configureApp(app: NestExpressApplication) {
    app.set(
      'trust proxy',
      app.get(ConfigService).getOrThrow<TrustProxy>('app.trustProxy'),
    );
    this.configureBodyParsers(app);
    this.configureCors(app);
    this.setupSwagger(app);
    app.setGlobalPrefix('api', {
      // strip leading '/' — setGlobalPrefix exclude expects bare paths
      // config.js is the SPA's runtime environment and must live at the root
      exclude: [METRICS_PATH.slice(1), 'config.js'],
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        exceptionFactory: (errors: ValidationError[]) => {
          const fieldErrors = flattenValidationErrors(errors);
          return new BadRequestException({
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            errors: fieldErrors,
          });
        },
      }),
    );
    // In the container Node is PID 1, which ignores the SIGTERM Nest re-raises
    // after its shutdown hooks, so the process lingered until Docker killed it
    // (AYC-1267). Exit explicitly instead.
    app.enableShutdownHooks([], { useProcessExit: true });
  }

  private static configureCors(
    app: Awaited<ReturnType<typeof NestFactory.create>>,
  ) {
    const configService = app.get(ConfigService);
    const isProduction =
      configService.get<string>('NODE_ENV', 'development') === 'production';

    const corsOptions: CorsOptions = {
      origin: this.determineAllowedOrigins(configService, isProduction),
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
      credentials: true,
      allowedHeaders: 'Content-Type, Accept, Authorization, cache-control',
      exposedHeaders: ['Set-Cookie'],
    };

    app.enableCors(corsOptions);
    Logger.log(
      `CORS configured for ${isProduction ? 'production' : 'development'} mode`,
    );
  }

  // CORS origin must return string[] | boolean per Express typing
  // eslint-disable-next-line sonarjs/function-return-type
  private static determineAllowedOrigins(
    configService: ConfigService,
    isProduction: boolean,
  ): string[] | boolean {
    const isCloudHosted = configService.get<boolean>('app.isCloudHosted');
    const isSelfHosted = configService.get<boolean>('app.isSelfHosted');
    const corsOrigins = configService.get<string>(
      'web.cors.allowedOrigins',
      '',
    );

    if (!isProduction) {
      return true; // Allow all origins in development
    }

    // If explicitly set, use the configured origins
    if (corsOrigins) {
      return corsOrigins.split(',').map((origin) => origin.trim());
    }

    if (isCloudHosted) {
      // Cloud/SaaS deployments require explicit CORS configuration for security
      Logger.error('CORS_ALLOWED_ORIGINS must be set for cloud deployments.');
      throw new Error('Missing CORS_ALLOWED_ORIGINS in cloud environment.');
    }

    if (isSelfHosted) {
      // Self-hosted deployments default to permissive for ease of use
      Logger.log(
        'Self-hosted deployment: allowing all origins by default. Set CORS_ALLOWED_ORIGINS to restrict.',
      );
      return true;
    }

    // Fallback for undefined APP_ENVIRONMENT: be permissive but warn
    Logger.warn(
      'APP_ENVIRONMENT not set. Allowing all origins. Set CORS_ALLOWED_ORIGINS or APP_ENVIRONMENT for better security.',
    );
    return true;
  }

  private static setupSwagger(
    app: Awaited<ReturnType<typeof NestFactory.create>>,
  ) {
    const config = new DocumentBuilder()
      .setTitle('Ayunis Core API')
      .setDescription('The Ayunis Core API description')
      .setVersion('1.0')
      .addTag('ayunis')
      .build();

    const document = SwaggerModule.createDocument(app, config);

    // Remove infrastructure endpoints that are not part of the public API
    if (METRICS_PATH in document.paths) {
      delete document.paths[METRICS_PATH];
    } else {
      Logger.warn(
        `Expected to remove ${METRICS_PATH} from OpenAPI spec but it was not found`,
      );
    }

    const embedded = createEmbeddedApiDocument(document);
    for (const path of Object.values(document.paths)) {
      for (const operation of Object.values(path)) {
        if (operation && typeof operation === 'object') {
          delete (operation as Record<string, unknown>)['x-surface-scope'];
          delete (operation as Record<string, unknown>)['x-embedded-bootstrap'];
        }
      }
    }
    SwaggerModule.setup('api/docs', app, document);
    SwaggerModule.setup('api/embedded-docs', app, embedded);
  }
}

interface FieldError {
  field: string;
  constraints: string[];
}

function flattenValidationErrors(
  errors: ValidationError[],
  parentField = '',
): FieldError[] {
  const result: FieldError[] = [];
  for (const error of errors) {
    const field = parentField
      ? `${parentField}.${error.property}`
      : error.property;
    if (error.constraints) {
      result.push({
        field,
        constraints: Object.keys(error.constraints),
      });
    }
    if (error.children?.length) {
      result.push(...flattenValidationErrors(error.children, field));
    }
  }
  return result;
}

Bootstrap.start().catch((err) => {
  console.error('🚨 Failed to start application:', err);
  process.exit(1); // Exit with error
});
