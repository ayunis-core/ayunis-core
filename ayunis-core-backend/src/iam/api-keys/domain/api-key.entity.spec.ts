import { randomUUID } from 'crypto';
import { ApiKey } from 'src/iam/api-keys/domain/api-key.entity';

const now = new Date('2026-06-01T12:00:00.000Z');

function anApiKey(
  overrides: Partial<Pick<ApiKey, 'expiresAt' | 'revokedAt'>> = {},
): ApiKey {
  return new ApiKey({
    name: 'OptiGov connector',
    prefix: 'abcdefghijkl',
    hash: 'stored-bcrypt-hash',
    orgId: randomUUID(),
    createdByUserId: null,
    ...overrides,
  });
}

describe('ApiKey', () => {
  it('stops being usable at the exact expiry instant', () => {
    const apiKey = anApiKey({ expiresAt: now });

    expect(apiKey.isActive(new Date(now.getTime() - 1))).toBe(true);
    expect(apiKey.isExpired(now)).toBe(true);
    expect(apiKey.isActive(now)).toBe(false);
  });

  it('treats an unreadable expiry date as expired instead of never expiring', () => {
    expect(anApiKey({ expiresAt: new Date(NaN) }).isExpired(now)).toBe(true);
  });

  it('is not usable once revoked, even without an expiry date', () => {
    const apiKey = anApiKey({ revokedAt: now });

    expect(apiKey.isExpired(now)).toBe(false);
    expect(apiKey.isActive(now)).toBe(false);
  });

  it('finds the prefix stored with a new secret, and none in a token that is too short', () => {
    const { secret, prefix } = ApiKey.formatSecret('abcdefghijklmnop');

    expect(ApiKey.lookupPrefixOf(secret)).toBe(prefix);
    expect(ApiKey.lookupPrefixOf('ayk_live_abcdefghijk')).toBeNull();
  });
});
