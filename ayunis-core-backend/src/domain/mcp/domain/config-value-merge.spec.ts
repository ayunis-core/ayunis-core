import {
  mergeFixedValues,
  mergeOrgConfigValues,
  mergeUserConfigValues,
} from './config-value-merge';
import type { ConfigField } from './value-objects/integration-config-schema';

describe('mergeFixedValues', () => {
  it('should override user-provided values with fixed values from schema', () => {
    const orgFields: ConfigField[] = [
      {
        key: 'authToken',
        label: 'Token',
        type: 'secret',
        required: true,
        value: 'sk-fixed-token',
      },
    ];

    const result = mergeFixedValues(
      { authToken: 'user-attempted-override' },
      orgFields,
    );

    expect(result.authToken).toBe('sk-fixed-token');
  });

  it('should preserve user-provided values for fields without fixed values', () => {
    const orgFields: ConfigField[] = [
      {
        key: 'endpointUrl',
        label: 'Endpoint',
        type: 'url',
        required: true,
      },
    ];

    const result = mergeFixedValues(
      { endpointUrl: 'https://example.com/api' },
      orgFields,
    );

    expect(result.endpointUrl).toBe('https://example.com/api');
  });

  it('should add fixed values even when user did not provide them', () => {
    const orgFields: ConfigField[] = [
      {
        key: 'systemKey',
        label: 'System Key',
        type: 'text',
        required: true,
        value: 'system-value',
      },
    ];

    const result = mergeFixedValues({}, orgFields);

    expect(result.systemKey).toBe('system-value');
  });
});

describe('an empty secret', () => {
  const fields: ConfigField[] = [
    { key: 'apiToken', label: 'API Token', type: 'secret', required: false },
  ];
  const stored = { apiToken: 'encrypted:old-token' };

  it('keeps the stored secret of the organization', () => {
    expect(mergeOrgConfigValues(stored, { apiToken: '' }, fields)).toEqual({
      values: stored,
      plaintextSecretKeys: [],
    });
  });

  it('clears the stored secret of a user', () => {
    expect(mergeUserConfigValues(stored, { apiToken: '' }, fields)).toEqual({
      values: { apiToken: '' },
      plaintextSecretKeys: [],
    });
  });
});
