import { randomUUID } from 'crypto';
import { Environment } from './environment.entity';
import { SetupTokenStatus } from './setup-token-status.enum';

describe('Environment.setupTokenStatus', () => {
  const issuedAt = new Date('2026-12-29T10:00:00Z');
  const environment = new Environment({
    orgId: randomUUID(),
    name: 'Ratsprotokolle',
    setupTokenHash: 'hash',
    setupTokenExpiresAt: new Date(
      issuedAt.getTime() + Environment.SETUP_TOKEN_TTL_MS,
    ),
  });

  it('reports a setup token as active for its first 24 hours', () => {
    expect(environment.setupTokenStatus(new Date('2026-12-30T09:59:59Z'))).toBe(
      SetupTokenStatus.ACTIVE,
    );
  });

  it('reports a setup token older than 24 hours as expired', () => {
    expect(environment.setupTokenStatus(new Date('2026-12-30T10:00:00Z'))).toBe(
      SetupTokenStatus.EXPIRED,
    );
  });

  it('reports no setup token once there is no hash, even with an expiry left over', () => {
    const used = new Environment({
      orgId: randomUUID(),
      name: 'Ratsprotokolle',
      setupTokenExpiresAt: new Date('2027-01-01T00:00:00Z'),
    });
    expect(used.setupTokenStatus(issuedAt)).toBe(SetupTokenStatus.NONE);
  });
});
