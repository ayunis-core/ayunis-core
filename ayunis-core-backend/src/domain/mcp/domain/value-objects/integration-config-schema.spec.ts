import type { ConfigField } from './integration-config-schema';
import {
  assertKnownConfigKeys,
  assertRequiredConfigValues,
  assertValidConfigSchema,
  fieldRequiresInput,
  isConfigValuePresent,
  isSystemFixedField,
  isUserEditableField,
  normalizeIntegrationConfigSchema,
} from './integration-config-schema';
import {
  McpInvalidConfigKeysError,
  McpMissingRequiredConfigError,
  McpValidationFailedError,
} from 'src/domain/mcp/domain/mcp.errors';

const field = (overrides: Partial<ConfigField> = {}): ConfigField => ({
  key: 'apiKey',
  label: 'API Key',
  type: 'secret',
  required: true,
  ...overrides,
});

describe('integration-config-schema predicates', () => {
  describe('isSystemFixedField', () => {
    it('is true only for a non-empty fixed value', () => {
      expect(isSystemFixedField(field({ value: 'sk-fixed' }))).toBe(true);
    });

    it('is false when value is absent', () => {
      expect(isSystemFixedField(field({ value: undefined }))).toBe(false);
    });

    it('is false for an empty-string value (not a real fixed value)', () => {
      expect(isSystemFixedField(field({ value: '' }))).toBe(false);
    });
  });

  describe('isConfigValuePresent', () => {
    it('is true for a non-empty trimmed string', () => {
      expect(isConfigValuePresent('value')).toBe(true);
    });

    it.each([undefined, null, '', '   '])('is false for %p', (value) => {
      expect(isConfigValuePresent(value)).toBe(false);
    });
  });

  describe('fieldRequiresInput', () => {
    it('is true for a required, non-fixed field', () => {
      expect(fieldRequiresInput(field({ required: true }))).toBe(true);
    });

    it('is false for an optional field', () => {
      expect(fieldRequiresInput(field({ required: false }))).toBe(false);
    });

    it('is false for a required field satisfied by a system-fixed value', () => {
      expect(
        fieldRequiresInput(field({ required: true, value: 'fixed' })),
      ).toBe(false);
    });
  });

  describe('isUserEditableField', () => {
    it('is true for a non-fixed field', () => {
      expect(isUserEditableField(field({ value: undefined }))).toBe(true);
    });

    it('is false for a system-fixed field', () => {
      expect(isUserEditableField(field({ value: 'fixed' }))).toBe(false);
    });
  });

  describe('normalizeIntegrationConfigSchema', () => {
    it('trims, removes empty values, and deduplicates OAuth scopes', () => {
      const result = normalizeIntegrationConfigSchema({
        authType: 'OAUTH',
        orgFields: [],
        userFields: [],
        oauth: {
          clientRegistration: 'automatic',
          scopes: [' openid ', '', 'profile', 'openid', '   '],
        },
      });

      expect(result.oauth?.scopes).toEqual(['openid', 'profile']);
    });

    it.each([
      {
        authType: 'OAUTH',
        oauth: undefined,
      },
      {
        authType: 'NO_AUTH',
        oauth: { clientRegistration: 'automatic' as const },
      },
    ])(
      'rejects mismatched OAuth presence for $authType',
      ({ authType, oauth }) => {
        expect(() =>
          normalizeIntegrationConfigSchema({
            authType,
            orgFields: [],
            userFields: [],
            oauth,
          }),
        ).toThrow(
          'OAuth configuration must be present if and only if authType is OAUTH',
        );
      },
    );

    it('rejects Authorization header mappings for OAuth integrations', () => {
      expect(() =>
        normalizeIntegrationConfigSchema({
          authType: 'OAUTH',
          orgFields: [],
          userFields: [
            {
              key: 'legacyToken',
              label: 'Legacy token',
              type: 'secret',
              required: false,
              headerName: ' authorization ',
            },
          ],
          oauth: { clientRegistration: 'static' },
        }),
      ).toThrow('OAuth configuration fields cannot map to Authorization');
    });

    it.each([undefined, 'manual'])(
      'rejects invalid OAuth client registration mode %p',
      (clientRegistration) => {
        expect(() =>
          normalizeIntegrationConfigSchema({
            authType: 'OAUTH',
            orgFields: [],
            userFields: [],
            oauth: { clientRegistration: clientRegistration as never },
          }),
        ).toThrow('OAuth clientRegistration must be automatic or static');
      },
    );
  });
});

describe('assertValidConfigSchema and assertKnownConfigKeys', () => {
  const field = {
    key: 'apiKey',
    label: 'API key',
    type: 'secret' as const,
    headerName: 'Authorization',
    required: true,
  };

  it('rejects duplicate keys across organization and user fields', () => {
    expect(() =>
      assertValidConfigSchema(
        {
          authType: 'CUSTOM',
          orgFields: [field],
          userFields: [{ ...field, headerName: 'X-User-Key' }],
        },
        'Records',
      ),
    ).toThrow(McpValidationFailedError);
  });

  it('rejects case-insensitive duplicate headers within a scope', () => {
    expect(() =>
      assertValidConfigSchema(
        {
          authType: 'CUSTOM',
          orgFields: [
            field,
            {
              ...field,
              key: 'secondKey',
              headerName: 'authorization',
            },
          ],
          userFields: [],
        },
        'Records',
      ),
    ).toThrow(McpValidationFailedError);
  });

  it('rejects organization values not declared by the schema', () => {
    expect(() =>
      assertKnownConfigKeys([field], { apiKey: 'token', unknown: 'value' }),
    ).toThrow(McpInvalidConfigKeysError);
  });
});

describe('assertRequiredConfigValues', () => {
  it('should not throw when all required fields are present', () => {
    const orgFields: ConfigField[] = [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
      },
      {
        key: 'endpoint',
        label: 'Endpoint',
        type: 'url',
        required: true,
      },
    ];

    expect(() =>
      assertRequiredConfigValues(orgFields, {
        apiKey: 'key-123',
        endpoint: 'https://example.com',
      }),
    ).not.toThrow();
  });

  it('should throw McpMissingRequiredConfigError when required fields are missing', () => {
    const orgFields: ConfigField[] = [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
      },
      {
        key: 'endpoint',
        label: 'Endpoint',
        type: 'url',
        required: true,
      },
    ];

    expect(() =>
      assertRequiredConfigValues(orgFields, {
        endpoint: 'https://example.com',
      }),
    ).toThrow(McpMissingRequiredConfigError);
  });

  it('should not throw for missing optional fields', () => {
    const orgFields: ConfigField[] = [
      {
        key: 'optionalField',
        label: 'Optional',
        type: 'text',
        required: false,
      },
    ];

    expect(() => assertRequiredConfigValues(orgFields, {})).not.toThrow();
  });

  it('should treat empty string as missing for required fields', () => {
    const orgFields: ConfigField[] = [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
      },
    ];

    expect(() => assertRequiredConfigValues(orgFields, { apiKey: '' })).toThrow(
      McpMissingRequiredConfigError,
    );
  });

  it('should treat whitespace-only value as missing for required fields', () => {
    const orgFields: ConfigField[] = [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'secret',
        required: true,
      },
    ];

    expect(() =>
      assertRequiredConfigValues(orgFields, { apiKey: '   ' }),
    ).toThrow(McpMissingRequiredConfigError);
  });

  it('should not require a system-fixed required field even without a stored value', () => {
    // Regression: a required field whose value is fixed by the marketplace
    // must not be demanded from the actor — it is satisfied by the schema and
    // is never persisted in user/org config.
    const fields: ConfigField[] = [
      {
        key: 'systemKey',
        label: 'System Key',
        type: 'secret',
        required: true,
        value: 'sk-fixed',
      },
    ];

    expect(() => assertRequiredConfigValues(fields, {})).not.toThrow();
  });
});
