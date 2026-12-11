import { validateEnv } from './env.validation';

function baseEnv(
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    NODE_ENV: 'development',
    JWT_SECRET: 'a-jwt-secret',
    COOKIE_SECRET: 'a-cookie-secret',
    ...overrides,
  };
}

function prodEnv(
  overrides: Record<string, string> = {},
): Record<string, string> {
  return baseEnv({
    NODE_ENV: 'production',
    COOKIE_SECURE: 'true',
    MINIO_INTERNAL_ENDPOINT: 'minio',
    MINIO_PUBLIC_ENDPOINT: 'minio.example.org',
    MINIO_PUBLIC_USE_SSL: 'true',
    MINIO_ROOT_USER: 'minio-user',
    MINIO_ROOT_PASSWORD: 'minio-password',
    MINIO_UPLOAD_ACCESS_KEY: 'minio-uploads',
    MINIO_UPLOAD_SECRET_KEY: 'minio-uploads-secret',
    REDIS_PASSWORD: 'redis-password',
    ...overrides,
  });
}

function without(
  env: Record<string, string>,
  ...keys: string[]
): Record<string, string> {
  const result = { ...env };
  for (const key of keys) {
    delete result[key];
  }
  return result;
}

describe('validateEnv', () => {
  it.each(['-1', '1.5', 'not-a-number', '1000ms', '1e3', '0x10', '2147483648'])(
    'rejects invalid database connection timeout %s',
    (value) => {
      expect(() =>
        validateEnv(baseEnv({ POSTGRES_CONNECTION_TIMEOUT_MS: value })),
      ).toThrow('POSTGRES_CONNECTION_TIMEOUT_MS');
    },
  );
  it.each(['', '0', '2500', '2147483647'])(
    'accepts database connection timeout %s',
    (value) => {
      expect(() =>
        validateEnv(baseEnv({ POSTGRES_CONNECTION_TIMEOUT_MS: value })),
      ).not.toThrow();
    },
  );

  it.each(['0', '-1', '1.5', 'three'])(
    'rejects invalid Gotenberg conversion limit %s',
    (value) => {
      expect(() =>
        validateEnv(baseEnv({ GOTENBERG_MAX_CONCURRENT_CONVERSIONS: value })),
      ).toThrow('GOTENBERG_MAX_CONCURRENT_CONVERSIONS');
    },
  );
  it.each(['', '1', '3'])('accepts Gotenberg conversion limit %s', (value) => {
    expect(() =>
      validateEnv(baseEnv({ GOTENBERG_MAX_CONCURRENT_CONVERSIONS: value })),
    ).not.toThrow();
  });

  it.each(['yes', 'TRUE', '1'])(
    'rejects invalid external subscription management flag %s',
    (value) => {
      expect(() =>
        validateEnv(baseEnv({ FEATURE_EXTERNAL_SUBSCRIPTIONS_ENABLED: value })),
      ).toThrow('FEATURE_EXTERNAL_SUBSCRIPTIONS_ENABLED');
    },
  );
  it.each(['', 'true', 'false'])(
    'accepts the external subscription flag %s',
    (value) => {
      expect(() =>
        validateEnv(baseEnv({ FEATURE_EXTERNAL_SUBSCRIPTIONS_ENABLED: value })),
      ).not.toThrow();
    },
  );
  it.each(['yes', 'TRUE', '1'])(
    'rejects invalid Excel add-in flag %s',
    (value) => {
      expect(() =>
        validateEnv(baseEnv({ FEATURE_EXCEL_ADDIN_ENABLED: value })),
      ).toThrow('FEATURE_EXCEL_ADDIN_ENABLED');
    },
  );
  it.each(['', 'true', 'false'])(
    'accepts the Excel add-in flag %s',
    (value) => {
      expect(() =>
        validateEnv(baseEnv({ FEATURE_EXCEL_ADDIN_ENABLED: value })),
      ).not.toThrow();
    },
  );
  it.each([
    'https://*.office.com',
    '*',
    'https://outlook.office.com/mail',
    "https://outlook.office.com 'unsafe-inline'",
    'https://outlook.office.com;script-src *',
    'outlook.office.com',
  ])('rejects the Outlook frame origin %s', (value) => {
    expect(() =>
      validateEnv(baseEnv({ OUTLOOK_ADDIN_FRAME_ORIGINS: value })),
    ).toThrow('OUTLOOK_ADDIN_FRAME_ORIGINS');
  });
  it('rejects a plain HTTP Outlook frame origin in production', () => {
    expect(() =>
      validateEnv(
        // eslint-disable-next-line sonarjs/no-clear-text-protocols -- invalid input under test
        prodEnv({ OUTLOOK_ADDIN_FRAME_ORIGINS: 'http://mail.customer.de' }),
      ),
    ).toThrow('OUTLOOK_ADDIN_FRAME_ORIGINS');
  });
  it('accepts a list of HTTPS Outlook frame origins in production', () => {
    expect(() =>
      validateEnv(
        prodEnv({
          OUTLOOK_ADDIN_FRAME_ORIGINS:
            'https://outlook.office.com, https://mail.customer.de:8443',
        }),
      ),
    ).not.toThrow();
  });
  it('returns the config unchanged when valid', () => {
    const env = baseEnv({ PORT: '3000' });

    expect(validateEnv(env)).toBe(env);
  });

  it('ignores unrelated process env vars (PATH, HOME, ...)', () => {
    expect(() =>
      validateEnv(baseEnv({ PATH: '/usr/bin', HOME: '/root' })),
    ).not.toThrow();
  });

  describe('required secrets', () => {
    it('throws when JWT_SECRET is missing', () => {
      expect(() => validateEnv(without(baseEnv(), 'JWT_SECRET'))).toThrow(
        /JWT_SECRET/,
      );
    });

    it('throws when COOKIE_SECRET is missing', () => {
      expect(() => validateEnv(without(baseEnv(), 'COOKIE_SECRET'))).toThrow(
        /COOKIE_SECRET/,
      );
    });

    it('treats a blank secret as missing', () => {
      expect(() => validateEnv(baseEnv({ JWT_SECRET: '   ' }))).toThrow(
        /JWT_SECRET/,
      );
    });

    it('lists every problem in a single error', () => {
      const env = without(baseEnv(), 'JWT_SECRET', 'COOKIE_SECRET');

      expect(() => validateEnv(env)).toThrow(/JWT_SECRET/);
      expect(() => validateEnv(env)).toThrow(/COOKIE_SECRET/);
    });
  });

  describe('typed optional variables', () => {
    it('rejects a non-numeric integer var', () => {
      expect(() =>
        validateEnv(
          baseEnv({ URL_RETRIEVER_MAX_DOWNLOAD_BYTES: 'not-a-number' }),
        ),
      ).toThrow(/URL_RETRIEVER_MAX_DOWNLOAD_BYTES/);
    });

    it.each([
      ['AUTH_ACCOUNT_LOCKOUT_MAX_ATTEMPTS', '0'],
      ['AUTH_ACCOUNT_LOCKOUT_MAX_ATTEMPTS', '1.5'],
      ['AUTH_ACCOUNT_LOCKOUT_MAX_ATTEMPTS', '1e2'],
      ['AUTH_ACCOUNT_LOCKOUT_MAX_ATTEMPTS', '0x10'],
      ['AUTH_ACCOUNT_LOCKOUT_WINDOW_MINUTES', '0'],
      ['AUTH_ACCOUNT_LOCKOUT_WINDOW_MINUTES', 'not-a-number'],
      ['PDF_MAX_UPLOAD_BYTES', '0'],
      ['PDF_MAX_UPLOAD_BYTES', '100MB'],
      ['PDF_MAX_UPLOAD_BYTES', '1.5'],
    ])('rejects invalid %s values', (key, value) => {
      expect(() => validateEnv(baseEnv({ [key]: value }))).toThrow(key);
    });

    it('accepts a valid integer var', () => {
      expect(() =>
        validateEnv(baseEnv({ URL_RETRIEVER_MAX_DOWNLOAD_BYTES: '1048576' })),
      ).not.toThrow();
    });

    it('treats a blank optional var as unset', () => {
      expect(() =>
        validateEnv(baseEnv({ URL_RETRIEVER_TIMEOUT_MS: '' })),
      ).not.toThrow();
    });

    it('rejects an invalid enum value', () => {
      expect(() =>
        validateEnv(baseEnv({ INTERNET_SEARCH_PROVIDER: 'google' })),
      ).toThrow(/INTERNET_SEARCH_PROVIDER/);
    });

    it('accepts a leftover retired feature flag', () => {
      expect(() =>
        validateEnv(baseEnv({ FEATURE_SKILLS_ENABLED: 'false' })),
      ).not.toThrow();
    });

    it('rejects a non-boolean webhook disable flag', () => {
      expect(() =>
        validateEnv(baseEnv({ DISABLE_ORG_EVENTS_WEBHOOKS: 'yes' })),
      ).toThrow(/DISABLE_ORG_EVENTS_WEBHOOKS/);
    });

    it('rejects a non-boolean mock inference flag', () => {
      expect(() => validateEnv(baseEnv({ MOCK_INFERENCE: '1' }))).toThrow(
        /MOCK_INFERENCE/,
      );
    });

    it('rejects a non-boolean OCR image text switch', () => {
      expect(() =>
        validateEnv(baseEnv({ OCR_IMAGE_TEXT_ENABLED: 'off' })),
      ).toThrow(/OCR_IMAGE_TEXT_ENABLED/);
    });

    it('rejects a non-boolean early embedding switch and accepts true, false or blank', () => {
      expect(() =>
        validateEnv(baseEnv({ INGESTION_EARLY_EMBEDDING: 'off' })),
      ).toThrow(/INGESTION_EARLY_EMBEDDING/);
      for (const value of ['false', 'true', '']) {
        expect(() =>
          validateEnv(baseEnv({ INGESTION_EARLY_EMBEDDING: value })),
        ).not.toThrow();
      }
    });

    it('accepts the OCR image text switch turned off, on, or left blank', () => {
      for (const value of ['false', 'true', '']) {
        expect(() =>
          validateEnv(baseEnv({ OCR_IMAGE_TEXT_ENABLED: value })),
        ).not.toThrow();
      }
    });

    it('rejects an Announcable org ID that is not a UUID', () => {
      expect(() =>
        validateEnv(baseEnv({ ANNOUNCABLE_ORG_ID: '../admin' })),
      ).toThrow(/ANNOUNCABLE_ORG_ID/);
    });

    it.each([
      'bbcb0cc9-f4b8-4e54-a2a7-bfcac8b98154',
      ' bbcb0cc9-f4b8-4e54-a2a7-bfcac8b98154\n',
    ])(
      'accepts the Announcable org ID %p, read trimmed like the config',
      (value) => {
        expect(() =>
          validateEnv(baseEnv({ ANNOUNCABLE_ORG_ID: value })),
        ).not.toThrow();
      },
    );

    it('rejects an Announcable URL that is not an http(s) URL', () => {
      expect(() =>
        validateEnv(baseEnv({ ANNOUNCABLE_URL: 'release-notes.locaboo.de' })),
      ).toThrow(/ANNOUNCABLE_URL/);
    });

    it('accepts a local stand-in for Announcable', () => {
      expect(() =>
        validateEnv(baseEnv({ ANNOUNCABLE_URL: 'http://127.0.0.1:3198' })),
      ).not.toThrow();
    });

    it('accepts a complete SSO OIDC relying-party configuration', () => {
      expect(() =>
        validateEnv(
          baseEnv({
            SSO_OIDC_ISSUER: 'https://sso.ayunis.de',
            SSO_OIDC_CLIENT_ID: 'ayunis-core-client',
            SSO_OIDC_CLIENT_SECRET: 'client-secret',
            SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY: 'a'.repeat(64),
            SSO_OIDC_CALLBACK_URL:
              'https://core.ayunis.de/api/auth/sso/oidc/callback',
          }),
        ),
      ).not.toThrow();
    });

    it('rejects a non-positive SSO reauthentication window', () => {
      expect(() =>
        validateEnv(baseEnv({ SSO_REAUTH_MAX_AGE_SECONDS: '0' })),
      ).toThrow(/SSO_REAUTH_MAX_AGE_SECONDS/);
    });

    it('rejects an invalid SSO transaction encryption key', () => {
      expect(() =>
        validateEnv(
          baseEnv({
            SSO_OIDC_ISSUER: 'https://sso.ayunis.de',
            SSO_OIDC_CLIENT_ID: 'ayunis-core-client',
            SSO_OIDC_CLIENT_SECRET: 'client-secret',
            SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY: 'too-short',
            SSO_OIDC_CALLBACK_URL:
              'https://core.ayunis.de/api/auth/sso/oidc/callback',
          }),
        ),
      ).toThrow(/SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY/);
    });

    it('rejects a partial SSO OIDC relying-party configuration', () => {
      expect(() =>
        validateEnv(
          baseEnv({
            SSO_OIDC_ISSUER: 'https://sso.ayunis.de',
            SSO_OIDC_CLIENT_ID: 'ayunis-core-client',
          }),
        ),
      ).toThrow(/SSO_OIDC_CLIENT_SECRET/);
    });

    it('rejects a malformed SSO OIDC URL without reporting an HTTPS violation', () => {
      let message = '';
      try {
        validateEnv(
          baseEnv({
            SSO_OIDC_ISSUER: 'not-a-url',
            SSO_OIDC_CLIENT_ID: 'ayunis-core-client',
            SSO_OIDC_CLIENT_SECRET: 'client-secret',
            SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY: 'a'.repeat(64),
            SSO_OIDC_CALLBACK_URL:
              'https://core.ayunis.de/api/auth/sso/oidc/callback',
          }),
        );
      } catch (error) {
        message = error instanceof Error ? error.message : '';
      }

      expect(message).toMatch(/SSO_OIDC_ISSUER.*URL/);
      expect(message).not.toContain(
        'SSO_OIDC_ISSUER must use HTTPS except for local development',
      );
    });

    it('accepts loopback HTTP for local SSO testing', () => {
      expect(() =>
        validateEnv(
          baseEnv({
            SSO_OIDC_ISSUER: 'http://localhost:8080',
            SSO_OIDC_CLIENT_ID: 'ayunis-core-client',
            SSO_OIDC_CLIENT_SECRET: 'client-secret',
            SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY: 'a'.repeat(64),
            SSO_OIDC_CALLBACK_URL:
              'http://localhost:3000/api/auth/sso/oidc/callback',
          }),
        ),
      ).not.toThrow();
    });

    it('rejects insecure non-loopback SSO URLs', () => {
      // eslint-disable-next-line sonarjs/no-clear-text-protocols -- invalid input under test
      const insecureIssuer = 'http://sso.ayunis.de';
      expect(() =>
        validateEnv(
          baseEnv({
            SSO_OIDC_ISSUER: insecureIssuer,
            SSO_OIDC_CLIENT_ID: 'ayunis-core-client',
            SSO_OIDC_CLIENT_SECRET: 'client-secret',
            SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY: 'a'.repeat(64),
            SSO_OIDC_CALLBACK_URL:
              'https://core.ayunis.de/api/auth/sso/oidc/callback',
          }),
        ),
      ).toThrow(/SSO_OIDC_ISSUER must use HTTPS/);
    });

    it('rejects non-HTTP SSO URLs', () => {
      // eslint-disable-next-line sonarjs/no-clear-text-protocols -- invalid input under test
      const nonHttpIssuer = 'ftp://sso.ayunis.de';
      expect(() =>
        validateEnv(
          baseEnv({
            SSO_OIDC_ISSUER: nonHttpIssuer,
            SSO_OIDC_CLIENT_ID: 'ayunis-core-client',
            SSO_OIDC_CLIENT_SECRET: 'client-secret',
            SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY: 'a'.repeat(64),
            SSO_OIDC_CALLBACK_URL:
              'https://core.ayunis.de/api/auth/sso/oidc/callback',
          }),
        ),
      ).toThrow(/SSO_OIDC_ISSUER must use HTTPS/);
    });
  });

  describe('connector encryption key', () => {
    const key = '0123456789abcdef'.repeat(4);

    it('requires a key while connectors are enabled, so credentials can never be saved unencrypted', () => {
      expect(() =>
        validateEnv(baseEnv({ FEATURE_CONNECTORS_ENABLED: 'true' })),
      ).toThrow(/CONNECTOR_ENCRYPTION_KEY is required/);
    });

    it('does not require a key while connectors are disabled', () => {
      expect(() =>
        validateEnv(baseEnv({ FEATURE_CONNECTORS_ENABLED: 'false' })),
      ).not.toThrow();
      expect(() => validateEnv(baseEnv())).not.toThrow();
    });

    it('accepts a 64-character hex key while connectors are enabled', () => {
      expect(() =>
        validateEnv(
          baseEnv({
            FEATURE_CONNECTORS_ENABLED: 'true',
            CONNECTOR_ENCRYPTION_KEY: key,
          }),
        ),
      ).not.toThrow();
    });

    it.each([
      ['too short', key.slice(1)],
      ['not hex', 'g'.repeat(64)],
    ])(
      'rejects a key that is %s, even while connectors are disabled',
      (_, value) => {
        expect(() =>
          validateEnv(baseEnv({ CONNECTOR_ENCRYPTION_KEY: value })),
        ).toThrow(/CONNECTOR_ENCRYPTION_KEY must be a 64-character hex string/);
      },
    );
  });

  describe.each([
    { name: 'ANONYMIZATION_PROVIDER', other: 'presidio' },
    { name: 'OCR_PROVIDER', other: 'mistral' },
  ])('$name', ({ name, other }) => {
    const ayunis = {
      [name]: 'ayunis',
      AYUNIS_INFERENCE_BASE_URL: 'https://inference.ayunis.de',
      AYUNIS_INFERENCE_AUTH_TOKEN: 'inference-token',
    };

    it.each(['foo', 'Ayunis', 'anonymize'])(
      'rejects the unknown provider %s',
      (value) => {
        expect(() => validateEnv(baseEnv({ [name]: value }))).toThrow(
          new RegExp(name),
        );
      },
    );

    it.each(['', other])(
      'needs no ayunis-inference settings for %j',
      (value) => {
        expect(() => validateEnv(baseEnv({ [name]: value }))).not.toThrow();
      },
    );

    it('accepts ayunis with the service URL and token', () => {
      expect(() => validateEnv(baseEnv(ayunis))).not.toThrow();
    });

    it.each(['AYUNIS_INFERENCE_AUTH_TOKEN', 'AYUNIS_INFERENCE_BASE_URL'])(
      'fails startup with ayunis but no %s, instead of failing at runtime',
      (key) => {
        expect(() => validateEnv(without(baseEnv(ayunis), key))).toThrow(
          new RegExp(`${key}.*${name} is "ayunis"`),
        );
        expect(() => validateEnv(baseEnv({ ...ayunis, [key]: ' ' }))).toThrow(
          new RegExp(key),
        );
      },
    );

    it('rejects a service URL that is not http(s) with ayunis', () => {
      expect(() =>
        validateEnv(
          baseEnv({ ...ayunis, AYUNIS_INFERENCE_BASE_URL: 'inference:8000' }),
        ),
      ).toThrow(/AYUNIS_INFERENCE_BASE_URL must be an http\(s\) URL/);
    });
  });

  describe('production rules', () => {
    it('passes with a fully configured production env', () => {
      expect(() => validateEnv(prodEnv())).not.toThrow();
    });

    it('requires COOKIE_SECURE to be "true"', () => {
      expect(() => validateEnv(prodEnv({ COOKIE_SECURE: 'false' }))).toThrow(
        /COOKIE_SECURE/,
      );
    });

    it('requires MinIO credentials', () => {
      const env = without(prodEnv(), 'MINIO_ROOT_USER', 'MINIO_ROOT_PASSWORD');

      expect(() => validateEnv(env)).toThrow(/MINIO_ACCESS_KEY/);
      expect(() => validateEnv(env)).toThrow(/MINIO_SECRET_KEY/);
    });

    it('requires a dedicated MinIO upload identity', () => {
      const env = without(
        prodEnv(),
        'MINIO_UPLOAD_ACCESS_KEY',
        'MINIO_UPLOAD_SECRET_KEY',
      );

      expect(() => validateEnv(env)).toThrow(/MINIO_UPLOAD_ACCESS_KEY/);
      expect(() =>
        validateEnv(prodEnv({ MINIO_UPLOAD_ACCESS_KEY: 'minio-user' })),
      ).toThrow(/not the server-side MinIO identity/);
      expect(() =>
        validateEnv(
          prodEnv({
            MINIO_ACCESS_KEY: 'app-user',
            MINIO_UPLOAD_ACCESS_KEY: 'app-user',
          }),
        ),
      ).toThrow(/not the server-side MinIO identity/);
      expect(() =>
        validateEnv(
          prodEnv({
            MINIO_ACCESS_KEY: 'app-user',
            MINIO_UPLOAD_ACCESS_KEY: 'minio-user',
          }),
        ),
      ).toThrow(/not the server-side MinIO identity/);
    });

    it('requires the internal MinIO endpoint', () => {
      const env = without(prodEnv(), 'MINIO_INTERNAL_ENDPOINT');

      expect(() => validateEnv(env)).toThrow(/MINIO_INTERNAL_ENDPOINT/);
    });

    it('requires the browser-reachable MinIO endpoint', () => {
      const env = without(prodEnv(), 'MINIO_PUBLIC_ENDPOINT');

      expect(() => validateEnv(env)).toThrow(/MINIO_PUBLIC_ENDPOINT/);
    });

    it('requires TLS on the browser-reachable MinIO endpoint', () => {
      const env = without(prodEnv(), 'MINIO_PUBLIC_USE_SSL');

      expect(() => validateEnv(env)).toThrow(/MINIO_PUBLIC_USE_SSL/);
    });

    it('rejects a browser-reachable MinIO endpoint served over plain HTTP', () => {
      const env = prodEnv({ MINIO_PUBLIC_USE_SSL: 'false' });

      expect(() => validateEnv(env)).toThrow(/MINIO_PUBLIC_USE_SSL/);
    });

    it('accepts MINIO_ACCESS_KEY / MINIO_SECRET_KEY as the credentials', () => {
      const env = without(prodEnv(), 'MINIO_ROOT_USER', 'MINIO_ROOT_PASSWORD');

      expect(() =>
        validateEnv({
          ...env,
          MINIO_ACCESS_KEY: 'access',
          MINIO_SECRET_KEY: 'secret',
        }),
      ).not.toThrow();
    });

    it('requires REDIS_PASSWORD', () => {
      const env = without(prodEnv(), 'REDIS_PASSWORD');

      expect(() => validateEnv(env)).toThrow(/REDIS_PASSWORD/);
    });

    it('does not apply production rules outside production', () => {
      expect(() =>
        validateEnv(baseEnv({ COOKIE_SECURE: 'false' })),
      ).not.toThrow();
    });
  });
});
