import { parseNonNegativeIntWithDefault } from 'src/common/util/number.util';
import { validateSubscriptionSyncRules } from './subscription-sync-env.validation';
import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  Matches,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsUrl,
  IsUUID,
  Min,
  Max,
  validateSync,
  type ValidationError,
} from 'class-validator';
import { validateTrustProxy } from 'src/config/trust-proxy';
import { isLoopbackHttpUrl } from 'src/config/sso-oidc-url';
import { validateFrameOrigins } from 'src/config/frame-origins';
import {
  SURFACE_REGISTRY,
  type SurfaceDefinition,
} from 'src/config/surface-registry';
import { validateConnectorRules } from 'src/config/connector-env.validation';
import { IsOptionalHttpUrl } from 'src/config/is-optional-http-url.decorator';
import { ANONYMIZATION_PROVIDERS } from 'src/config/anonymization.config';
import { validateAyunisInferenceRules } from 'src/config/ayunis-inference-env.validation';
import { OCR_PROVIDERS } from 'src/config/retrieval.config';

const NODE_ENVS = ['development', 'production', 'test'] as const;
const BOOLEAN_STRINGS = ['true', 'false'] as const;

/**
 * The single source of truth for a valid backend environment (mirrors
 * .env.example). `validateEnv` runs at boot via ConfigModule.forRoot's
 * `validate` hook for every entrypoint that loads `rootConfigs` (AppModule,
 * CliModule), so a missing/invalid variable fails startup with one message
 * listing every problem — instead of silently falling back to a default
 * (masking a typo'd var) or crashing lazily deep in the DI graph.
 *
 * The requiredness rules previously scattered across config factories (the
 * auth JWT/COOKIE assert, the MinIO/Redis production asserts) are consolidated
 * here so validity lives in one place; the factories only read values.
 *
 * Optional variables are validated for shape *when present* — an empty/blank
 * value counts as unset (dotenv turns `FOO=` into `""`), matching the
 * `?? default` semantics the factories still use for their default values.
 */
export class EnvironmentVariables {
  // Runtime
  @IsOptional() @IsIn(NODE_ENVS) NODE_ENV?: string;
  @IsOptional() @IsIn(['self-hosted', 'cloud']) APP_ENVIRONMENT?: string;

  // App / HTTP
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) PORT?: number;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) DISABLE_REGISTRATION?: string;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) DISABLE_ORG_EVENTS_WEBHOOKS?: string;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) MOCK_INFERENCE?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  HTTP_KEEP_ALIVE_TIMEOUT_MS?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  GOTENBERG_MAX_CONCURRENT_CONVERSIONS?: number;

  @IsOptional()
  @IsIn(BOOLEAN_STRINGS)
  FEATURE_EXTERNAL_SUBSCRIPTIONS_ENABLED?: string;

  @IsOptional()
  @IsIn(BOOLEAN_STRINGS)
  FEATURE_MEMORY_ENABLED?: string;

  @IsOptional()
  @IsIn(BOOLEAN_STRINGS)
  FEATURE_CONNECTORS_ENABLED?: string;

  @IsOptional()
  @IsIn(BOOLEAN_STRINGS)
  FEATURE_OPARL_ENABLED?: string;

  @IsOptional()
  @IsIn(BOOLEAN_STRINGS)
  FEATURE_EXCEL_ADDIN_ENABLED?: string;

  @IsOptional()
  @IsIn(BOOLEAN_STRINGS)
  FEATURE_WORD_ADDIN_ENABLED?: string;

  // Auth — JWT_SECRET / COOKIE_SECRET are required in every environment; there
  // is no insecure default fallback (a shared default would let anyone forge
  // auth tokens/cookies). COOKIE_SECURE=true is additionally required in
  // production, enforced by validateProductionRules below.
  @IsNotEmpty({
    message:
      'JWT_SECRET is required (generate one with `openssl rand -hex 32`)',
  })
  JWT_SECRET!: string;
  @IsNotEmpty({
    message:
      'COOKIE_SECRET is required (generate one with `openssl rand -hex 32`)',
  })
  COOKIE_SECRET!: string;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) COOKIE_SECURE?: string;
  @IsOptional() @IsIn(['lax', 'strict', 'none']) COOKIE_SAME_SITE?: string;
  @IsOptional() @IsIn(['local', 'cloud']) AUTH_PROVIDER?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  PASSWORD_HASH_ROUNDS?: number;
  @IsOptional()
  @Matches(/^[1-9]\d*$/, {
    message: '$property must be a positive decimal integer',
  })
  AUTH_ACCOUNT_LOCKOUT_MAX_ATTEMPTS?: string;
  @IsOptional()
  @Matches(/^[1-9]\d*$/, {
    message: '$property must be a positive decimal integer',
  })
  AUTH_ACCOUNT_LOCKOUT_WINDOW_MINUTES?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  SESSION_REFRESH_GRACE_SECONDS?: number;

  // Municipal SSO — optional as a group so local authentication remains
  // available before the broker integration is configured.
  @IsOptional()
  @IsUrl({ require_protocol: true, require_tld: false })
  SSO_OIDC_ISSUER?: string;
  @IsOptional() @IsNotEmpty() SSO_OIDC_CLIENT_ID?: string;
  @IsOptional() @IsNotEmpty() SSO_OIDC_CLIENT_SECRET?: string;
  @IsOptional() @IsNotEmpty() SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY?: string;
  @IsOptional()
  @IsUrl({ require_protocol: true, require_tld: false })
  SSO_OIDC_CALLBACK_URL?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  SSO_REAUTH_MAX_AGE_SECONDS?: number;
  @IsOptional() @IsNotEmpty() SSO_ZITADEL_IDENTITY_CLEANUP_TOKEN?: string;

  // Database
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) POSTGRES_PORT?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  POSTGRES_POOL_SIZE?: number;
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? parseNonNegativeIntWithDefault(value, NaN)
      : value,
  )
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  POSTGRES_CONNECTION_TIMEOUT_MS?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  POSTGRES_STATEMENT_TIMEOUT_MS?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  POSTGRES_IDLE_TX_TIMEOUT_MS?: number;

  // Storage (MinIO) — production requires the internal endpoint and credentials.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  MINIO_INTERNAL_PORT?: number;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) MINIO_INTERNAL_USE_SSL?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  MINIO_PUBLIC_PORT?: number;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) MINIO_PUBLIC_USE_SSL?: string;

  // Redis — production requires REDIS_PASSWORD (see production rules).
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) REDIS_PORT?: number;

  // Emails (SMTP)
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) SMTP_PORT?: number;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) SMTP_SECURE?: string;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) SMTP_REQUIRE_TLS?: string;

  // Subscriptions / trial
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  SUBSCRIPTIONS_PRICE_PER_SEAT_MONTHLY?: number;
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  SUBSCRIPTIONS_PRICE_PER_SEAT_YEARLY?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  TRIAL_CREDITS?: number;

  // Retrieval / tools / URL retriever
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  PROCESSING_MAX_PDF_PAGES?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  PDF_MAX_UPLOAD_BYTES?: number;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) OCR_IMAGE_TEXT_ENABLED?: string;
  @IsOptional() @IsIn(OCR_PROVIDERS) OCR_PROVIDER?: string;
  @IsOptional() @IsIn(BOOLEAN_STRINGS) INGESTION_EARLY_EMBEDDING?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  EMBEDDINGS_MAX_CONCURRENCY?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  ROUTINES_WORKER_CONCURRENCY?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  ROUTINES_RUN_TIMEOUT_MINUTES?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  RECORDING_SUMMARY_CONCURRENCY?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  SOURCE_GET_TEXT_MAX_LINES?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  SOURCE_GET_TEXT_MAX_CHARS?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  URL_RETRIEVER_TIMEOUT_MS?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  URL_RETRIEVER_MAX_DOWNLOAD_BYTES?: number;

  // Internet search
  @IsOptional() @IsIn(['brave', 'staan']) INTERNET_SEARCH_PROVIDER?: string;
  @IsOptional() @IsIn(['de-de', 'en-us', 'fr-fr']) STAAN_SEARCH_MARKET?: string;

  @IsOptional() @IsIn(ANONYMIZATION_PROVIDERS) ANONYMIZATION_PROVIDER?: string;

  // Retention
  @IsOptional() @IsIn(BOOLEAN_STRINGS) RETENTION_DRY_RUN?: string;

  // Release notes — validated as `releaseNotesConfig` reads it, trimmed.
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsUUID()
  ANNOUNCABLE_ORG_ID?: string;
  @IsOptionalHttpUrl() ANNOUNCABLE_URL?: string;

  // Advent calendar — e2e tests only; validated as `adventCalendarConfig` reads it.
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsISO8601({ strict: true })
  ADVENT_CALENDAR_NOW?: string;

  // Connectors
  @IsOptionalHttpUrl() MICROSOFT_LOGIN_URL?: string;
  @IsOptionalHttpUrl() MICROSOFT_GRAPH_URL?: string;
}

/**
 * dotenv turns `FOO=` into `""`, but class-validator's `@IsOptional` only skips
 * `null`/`undefined`. Drop blank string values so they count as unset and the
 * optional shape checks (and the required-secret checks) behave correctly.
 */
function withoutBlanks(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config)) {
    if (typeof value === 'string' && value.trim() === '') {
      continue;
    }
    result[key] = value;
  }
  return result;
}

function collectConstraintMessages(errors: ValidationError[]): string[] {
  return errors.flatMap((error) => Object.values(error.constraints ?? {}));
}

/**
 * Browser upload URLs are signed as this identity, and MinIO honours a signed
 * PUT as CopyObject authorised as the signer, so the signer must be a user that
 * is limited to the upload prefix rather than the server-side identity.
 */
function validateUploadIdentity(env: Record<string, unknown>): string[] {
  if (!env.MINIO_UPLOAD_ACCESS_KEY || !env.MINIO_UPLOAD_SECRET_KEY) {
    return [
      'MINIO_UPLOAD_ACCESS_KEY and MINIO_UPLOAD_SECRET_KEY are required in ' +
        'production (a MinIO user limited to uploads; see DEPLOYMENT.md)',
    ];
  }
  // Either identity signs as root: the SDK client uses MINIO_ACCESS_KEY when
  // set, and MINIO_ROOT_USER is the server's own superuser regardless.
  const serverIdentities = [env.MINIO_ACCESS_KEY, env.MINIO_ROOT_USER];
  if (serverIdentities.includes(env.MINIO_UPLOAD_ACCESS_KEY)) {
    return [
      'MINIO_UPLOAD_ACCESS_KEY must be a dedicated upload user, not the ' +
        'server-side MinIO identity',
    ];
  }
  return [];
}

/**
 * The browser-reachable endpoint is what signs direct upload URLs. Unset,
 * storage.config falls back to the internal endpoint and the app boots clean
 * while signing URLs no browser can resolve; without TLS the signed URL is
 * http:// and the HTTPS app origin blocks it as mixed content. Both fail only
 * in the browser, where no backend log records them.
 */
function validatePublicEndpoint(env: Record<string, unknown>): string[] {
  if (!env.MINIO_PUBLIC_ENDPOINT) {
    return [
      'MINIO_PUBLIC_ENDPOINT is required in production (the browser-reachable ' +
        'MinIO host used to sign direct upload URLs; see DEPLOYMENT.md)',
    ];
  }
  if (env.MINIO_PUBLIC_USE_SSL !== 'true') {
    return [
      'MINIO_PUBLIC_USE_SSL must be "true" in production; upload URLs would ' +
        'otherwise be signed as http:// and blocked as mixed content by the ' +
        'HTTPS app origin',
    ];
  }
  return [];
}

/**
 * Cross-field rules that only apply in production, folded in from the former
 * storage/redis/auth factory asserts. Blank values are already dropped, so a
 * missing secret is `undefined` here.
 */
function validateProductionRules(env: Record<string, unknown>): string[] {
  if (env.NODE_ENV !== 'production') {
    return [];
  }
  const messages: string[] = [];
  if (env.COOKIE_SECURE !== 'true') {
    messages.push(
      'COOKIE_SECURE must be "true" in production; session cookies would ' +
        'otherwise be sent over unencrypted HTTP (requires HTTPS)',
    );
  }
  if (!env.MINIO_ACCESS_KEY && !env.MINIO_ROOT_USER) {
    messages.push(
      'MINIO_ACCESS_KEY (or MINIO_ROOT_USER) is required in production',
    );
  }
  if (!env.MINIO_SECRET_KEY && !env.MINIO_ROOT_PASSWORD) {
    messages.push(
      'MINIO_SECRET_KEY (or MINIO_ROOT_PASSWORD) is required in production',
    );
  }
  if (!env.MINIO_INTERNAL_ENDPOINT) {
    messages.push('MINIO_INTERNAL_ENDPOINT is required in production');
  }
  messages.push(...validatePublicEndpoint(env));
  messages.push(...validateUploadIdentity(env));
  if (!env.REDIS_PASSWORD) {
    messages.push(
      'REDIS_PASSWORD is required in production (Redis must run with ' +
        'authentication; generate one with `openssl rand -hex 32`)',
    );
  }
  return messages;
}

const SSO_OIDC_KEYS = [
  'SSO_OIDC_ISSUER',
  'SSO_OIDC_CLIENT_ID',
  'SSO_OIDC_CLIENT_SECRET',
  'SSO_OIDC_CALLBACK_URL',
  'SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY',
] as const;

function validateSsoOidcRules(env: Record<string, unknown>): string[] {
  const configured = SSO_OIDC_KEYS.filter((key) => env[key] !== undefined);
  if (configured.length === 0) {
    return [];
  }
  const messages = SSO_OIDC_KEYS.filter((key) => env[key] === undefined).map(
    (key) => `${key} is required when municipal SSO OIDC is configured`,
  );
  for (const key of ['SSO_OIDC_ISSUER', 'SSO_OIDC_CALLBACK_URL'] as const) {
    const value = env[key];
    if (
      typeof value === 'string' &&
      usesDisallowedSsoProtocol(value, env.NODE_ENV === 'production')
    ) {
      messages.push(`${key} must use HTTPS except for local development`);
    }
  }
  const encryptionKey = env.SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY;
  if (
    typeof encryptionKey === 'string' &&
    !/^[0-9a-f]{64}$/i.test(encryptionKey)
  ) {
    messages.push(
      'SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY must be a 64-character hex string',
    );
  }
  return messages;
}

function usesDisallowedSsoProtocol(
  value: string,
  isProduction: boolean,
): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol !== 'https:' && (isProduction || !isLoopbackHttpUrl(value))
    );
  } catch {
    return false;
  }
}

/**
 * Validate the whole environment at boot. Returns the untouched config on
 * success (factories keep reading `process.env`); throws one aggregated error
 * listing every problem otherwise.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const env = withoutBlanks(config);
  const validated = plainToInstance(EnvironmentVariables, env);
  const errors = validateSync(validated, { skipMissingProperties: false });
  const messages = [
    ...collectConstraintMessages(errors),
    ...validateProductionRules(env),
    ...validateTrustProxy(env.TRUST_PROXY),
    ...validateSsoOidcRules(env),
    ...Object.values<SurfaceDefinition>(SURFACE_REGISTRY).flatMap(
      ({ framing }) =>
        framing && 'originsEnvKey' in framing
          ? validateFrameOrigins(env, framing.originsEnvKey)
          : [],
    ),
    ...validateConnectorRules(env),
    ...validateAyunisInferenceRules(env),
    ...validateSubscriptionSyncRules(env),
  ];
  if (messages.length > 0) {
    messages.sort((a, b) => a.localeCompare(b));
    throw new Error(
      'Invalid environment configuration — fix the following and restart:\n' +
        messages.map((message) => `  - ${message}`).join('\n'),
    );
  }
  return config;
}
