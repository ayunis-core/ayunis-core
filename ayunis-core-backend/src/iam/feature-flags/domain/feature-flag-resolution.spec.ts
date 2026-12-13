import { resolveFeatureFlag } from './feature-flag-resolution';
import { FeatureFlagSource } from './value-objects/feature-flag-source.enum';

const ON = true;
const OFF = false;
const UNSET = null;
const { SERVER, ORG, PLATFORM, DEFAULT } = FeatureFlagSource;

describe('resolveFeatureFlag', () => {
  // server, org, platform → enabled, source (built-in default off)
  it.each([
    [ON, ON, ON, ON, SERVER],
    [ON, ON, OFF, ON, SERVER],
    [ON, ON, UNSET, ON, SERVER],
    [ON, OFF, ON, ON, SERVER],
    [ON, OFF, OFF, ON, SERVER],
    [ON, OFF, UNSET, ON, SERVER],
    [ON, UNSET, ON, ON, SERVER],
    [ON, UNSET, OFF, ON, SERVER],
    [ON, UNSET, UNSET, ON, SERVER],
    [OFF, ON, ON, OFF, SERVER],
    [OFF, ON, OFF, OFF, SERVER],
    [OFF, ON, UNSET, OFF, SERVER],
    [OFF, OFF, ON, OFF, SERVER],
    [OFF, OFF, OFF, OFF, SERVER],
    [OFF, OFF, UNSET, OFF, SERVER],
    [OFF, UNSET, ON, OFF, SERVER],
    [OFF, UNSET, OFF, OFF, SERVER],
    [OFF, UNSET, UNSET, OFF, SERVER],
    [UNSET, ON, ON, ON, ORG],
    [UNSET, ON, OFF, ON, ORG],
    [UNSET, ON, UNSET, ON, ORG],
    [UNSET, OFF, ON, OFF, ORG],
    [UNSET, OFF, OFF, OFF, ORG],
    [UNSET, OFF, UNSET, OFF, ORG],
    [UNSET, UNSET, ON, ON, PLATFORM],
    [UNSET, UNSET, OFF, OFF, PLATFORM],
    [UNSET, UNSET, UNSET, OFF, DEFAULT],
  ])(
    'with server %p, org %p and platform %p resolves to %p from %s',
    (server, org, platform, enabled, source) => {
      expect(
        resolveFeatureFlag({ server, org, platform, builtInDefault: false }),
      ).toEqual({ enabled, source });
    },
  );

  it('falls back to a built-in default that is on when no level sets the flag', () => {
    expect(
      resolveFeatureFlag({
        server: null,
        org: null,
        platform: null,
        builtInDefault: true,
      }),
    ).toEqual({ enabled: true, source: DEFAULT });
  });
});
