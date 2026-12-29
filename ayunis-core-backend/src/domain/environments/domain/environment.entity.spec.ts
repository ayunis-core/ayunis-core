import type { EnvironmentManifest } from '@ayunis/environment-protocol';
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

describe('Environment.effectiveDescription', () => {
  function withInstructions(
    instructions: string | null,
    description: string | null = null,
  ): Environment {
    const manifest: EnvironmentManifest = {
      capabilities: { files: 'read-only', shell: false },
      tools: [],
      instructions,
      skills: [],
      invalidItems: [],
    };
    return new Environment({
      orgId: randomUUID(),
      name: 'Ratsprotokolle',
      description,
      manifest,
    });
  }

  it('keeps the description the admin wrote, whatever AGENTS.md says', () => {
    const environment = withInstructions(
      'Protokolle des Gemeinderats.',
      'Ratsprotokolle seit 2010',
    );
    expect(environment.effectiveDescription()).toBe('Ratsprotokolle seit 2010');
  });

  it('takes the first paragraph of AGENTS.md below its headings when the description is empty', () => {
    const environment = withInstructions(
      [
        '# Ratsprotokolle',
        '',
        'Protokolle des Gemeinderats',
        'seit 2010, als PDF.',
        '',
        '## Ablage',
        'Ein Ordner pro Jahr.',
      ].join('\n'),
      '   ',
    );
    expect(environment.effectiveDescription()).toBe(
      'Protokolle des Gemeinderats seit 2010, als PDF.',
    );
  });

  it('falls back to the first heading when AGENTS.md has no paragraph', () => {
    expect(
      withInstructions('# Ratsprotokolle\n\n## Ablage').effectiveDescription(),
    ).toBe('Ratsprotokolle');
  });

  it('shortens a long first paragraph to the description limit', () => {
    const description = withInstructions(
      'Protokoll '.repeat(200),
    ).effectiveDescription();
    expect(description).toHaveLength(Environment.DESCRIPTION_MAX_LENGTH);
    expect(description?.endsWith('…')).toBe(true);
  });

  it('has no description without one and without AGENTS.md', () => {
    expect(withInstructions(null).effectiveDescription()).toBeNull();
    expect(withInstructions('  \n').effectiveDescription()).toBeNull();
    expect(
      new Environment({
        orgId: randomUUID(),
        name: 'Ratsprotokolle',
      }).effectiveDescription(),
    ).toBeNull();
  });
});
