import { describe, expect, it } from 'vitest';

import {
  openSessionRequestSchema,
  pollResponseSchema,
  postMessagesRequestSchema,
  registerRequestSchema,
} from './endpoints';
import { reconnectDelayMs, RECONNECT_BACKOFF } from './liveness';
import {
  environmentManifestSchema,
  type EnvironmentManifest,
} from './manifest';
import { parseRunnerRequest } from './parse-runner-request';
import { ENVIRONMENT_PROTOCOL_VERSION } from './version';

const manifest: EnvironmentManifest = {
  capabilities: { files: 'read-only', shell: false },
  tools: [
    { name: 'read', description: 'Reads a file' },
    { name: 'ris.search_minutes', title: 'Search council minutes' },
  ],
  instructions: '# Ratsprotokolle\nMinutes since 2010.',
  skills: [
    {
      name: 'council-minutes',
      description: 'How to find decisions in the minutes',
      path: '.agents/skills/council-minutes/SKILL.md',
    },
  ],
  invalidItems: [
    { kind: 'plugin', path: '/plugins/broken', reason: 'plugin.json missing' },
  ],
};

const openSession = (overrides: Record<string, unknown> = {}) => ({
  protocolVersion: ENVIRONMENT_PROTOCOL_VERSION,
  runnerVersion: '1.0.0',
  manifest,
  ...overrides,
});

const withManifest = (overrides: Partial<Record<string, unknown>>) =>
  openSession({ manifest: { ...manifest, ...overrides } });

describe('environment manifest', () => {
  it('accepts a complete manifest', () => {
    expect(environmentManifestSchema.parse(manifest)).toEqual(manifest);
  });

  it('accepts a working directory without AGENTS.md', () => {
    expect(
      environmentManifestSchema.safeParse({ ...manifest, instructions: null })
        .success,
    ).toBe(true);
  });

  it.each([
    ['unknown file access', { capabilities: { files: 'all', shell: false } }],
    ['missing shell flag', { capabilities: { files: 'read-only' } }],
    ['tool name with spaces', { tools: [{ name: 'search minutes' }] }],
    ['duplicate tool names', { tools: [{ name: 'read' }, { name: 'read' }] }],
    [
      'skill name with capitals',
      { skills: [{ ...manifest.skills[0], name: 'Council' }] },
    ],
    [
      'skill without description',
      { skills: [{ ...manifest.skills[0], description: '' }] },
    ],
    [
      'duplicate skill names',
      { skills: [manifest.skills[0], manifest.skills[0]] },
    ],
    [
      'invalid item without reason',
      { invalidItems: [{ kind: 'skill', path: '/skills/x' }] },
    ],
    ['missing instructions field', { instructions: undefined }],
  ])('rejects a manifest with %s', (_case, overrides) => {
    expect(
      openSessionRequestSchema.safeParse(withManifest(overrides)).success,
    ).toBe(false);
  });

  it('accepts warnings and manifests of runners that send none', () => {
    const warnings = [
      {
        name: 'ratsinfo',
        path: '/plugins/ratsinfo/hooks.json',
        message: 'Hooks are not supported; hooks.json is ignored.',
      },
    ];

    expect(
      environmentManifestSchema.parse({ ...manifest, warnings }).warnings,
    ).toEqual(warnings);
    expect(environmentManifestSchema.parse(manifest).warnings).toBeUndefined();
    expect(
      environmentManifestSchema.safeParse({
        ...manifest,
        warnings: [{ path: '/plugins/x' }],
      }).success,
    ).toBe(false);
  });

  it('ignores fields added by newer runners of the same protocol version', () => {
    const parsed = openSessionRequestSchema.parse(
      openSession({
        manifest: { ...manifest, plugins: [] },
        hostname: 'rathaus-01',
      }),
    );

    expect(parsed).toEqual(openSession());
  });
});

describe('protocol versions', () => {
  it.each([
    ['register', registerRequestSchema],
    ['open session', openSessionRequestSchema],
  ] as const)(
    '%s schema rejects unknown protocol versions',
    (_name, schema) => {
      const body = {
        ...openSession({ protocolVersion: 2 }),
        setupToken: 'token',
      };

      const result = schema.safeParse(body);

      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toContain(
        'protocol version 2 is newer',
      );
    },
  );

  it('rejects an unknown version before validating the rest of the body', () => {
    const result = parseRunnerRequest(openSessionRequestSchema, {
      protocolVersion: 2,
      manifest: { shapeOfVersion2: true },
    });

    expect(result).toEqual({
      success: false,
      status: 400,
      error: {
        code: 'unsupported_protocol_version',
        message: expect.stringContaining(
          'Update Ayunis or install an environment runner release',
        ),
        supportedProtocolVersions: [1],
      },
    });
  });

  it('tells an outdated runner to update itself', () => {
    const result = parseRunnerRequest(registerRequestSchema, {
      protocolVersion: 0,
      runnerVersion: '0.1.0',
      setupToken: 'token',
    });

    expect(result.success).toBe(false);
    expect(!result.success && result.error.message).toContain(
      'Update the environment runner',
    );
  });

  it('reports other contract violations as invalid requests', () => {
    const result = parseRunnerRequest(registerRequestSchema, {
      protocolVersion: ENVIRONMENT_PROTOCOL_VERSION,
      runnerVersion: '1.0.0',
    });

    expect(result).toEqual({
      success: false,
      status: 400,
      error: {
        code: 'invalid_request',
        message: expect.stringContaining('setupToken'),
      },
    });
  });
});

describe('message batches', () => {
  const message = { jsonrpc: '2.0', method: 'notifications/initialized' };

  it('rejects batches whose seq numbers do not increase', () => {
    expect(
      pollResponseSchema.safeParse({
        messages: [
          { seq: 2, message },
          { seq: 1, message },
        ],
      }).success,
    ).toBe(false);
  });

  it('rejects empty posts and frames that are not JSON-RPC 2.0', () => {
    expect(postMessagesRequestSchema.safeParse({ messages: [] }).success).toBe(
      false,
    );
    expect(
      postMessagesRequestSchema.safeParse({
        messages: [{ seq: 1, message: { jsonrpc: '1.0', method: 'x' } }],
      }).success,
    ).toBe(false);
  });
});

describe('reconnect backoff', () => {
  it('doubles from 1 s and stays at 30 s', () => {
    const delays = [0, 1, 2, 3, 4, 5, 10].map((attempt) =>
      reconnectDelayMs(attempt, RECONNECT_BACKOFF, () => 0.5),
    );

    expect(delays).toEqual([
      1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000,
    ]);
  });

  it('never exceeds the maximum with jitter', () => {
    expect(reconnectDelayMs(10, RECONNECT_BACKOFF, () => 1)).toBe(30_000);
    expect(reconnectDelayMs(0, RECONNECT_BACKOFF, () => 0)).toBe(800);
  });
});
