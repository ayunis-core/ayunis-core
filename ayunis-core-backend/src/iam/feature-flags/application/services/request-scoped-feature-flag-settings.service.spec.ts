import { AsyncLocalStorage } from 'node:async_hooks';
import type { UUID } from 'crypto';
import { ClsService } from 'nestjs-cls';
import type { FeatureFlagSettings } from 'src/iam/feature-flags/domain/feature-flag-settings';
import { RequestScopedFeatureFlagSettingsService } from './request-scoped-feature-flag-settings.service';

const ORG_A = '6a1f2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d' as UUID;
const ORG_B = '7b2a3d4e-5f6a-4b7c-9d8e-0f1a2b3c4d5e' as UUID;

describe('RequestScopedFeatureFlagSettingsService', () => {
  let cls: ClsService;
  let saved: Record<UUID, FeatureFlagSettings>;
  let findForOrg: jest.Mock<Promise<FeatureFlagSettings>, [UUID]>;
  let service: RequestScopedFeatureFlagSettingsService;

  beforeEach(() => {
    cls = new ClsService(new AsyncLocalStorage());
    saved = {
      [ORG_A]: { platform: {}, org: { recordingsEnabled: true } },
      [ORG_B]: { platform: {}, org: {} },
    };
    findForOrg = jest.fn((orgId: UUID) => Promise.resolve(saved[orgId]));
    service = new RequestScopedFeatureFlagSettingsService(cls, {
      findForOrg,
      findPlatform: jest.fn(),
      setPlatform: jest.fn(),
      orgExists: jest.fn(),
      setOrg: jest.fn(),
    });
  });

  it('reads the settings of an org once per request, also for concurrent checks', async () => {
    await cls.run(async () => {
      const [first, second] = await Promise.all([
        service.load(ORG_A),
        service.load(ORG_A),
      ]);
      const third = await service.load(ORG_A);

      expect(first).toEqual(saved[ORG_A]);
      expect(second).toEqual(saved[ORG_A]);
      expect(third).toEqual(saved[ORG_A]);
    });

    expect(findForOrg).toHaveBeenCalledTimes(1);
  });

  it('applies a setting saved after a request from the next request on', async () => {
    await cls.run(async () => {
      await service.load(ORG_A);
      saved[ORG_A] = { platform: {}, org: { recordingsEnabled: false } };
      expect(await service.load(ORG_A)).toEqual({
        platform: {},
        org: { recordingsEnabled: true },
      });
    });

    await cls.run(async () => {
      expect(await service.load(ORG_A)).toEqual({
        platform: {},
        org: { recordingsEnabled: false },
      });
    });
  });

  it('keeps the settings of different orgs in one request apart', async () => {
    await cls.run(async () => {
      expect(await service.load(ORG_A)).toEqual(saved[ORG_A]);
      expect(await service.load(ORG_B)).toEqual(saved[ORG_B]);
    });
  });

  it('reads again after a failed read in the same request', async () => {
    findForOrg.mockRejectedValueOnce(new Error('connection reset'));

    await cls.run(async () => {
      await expect(service.load(ORG_A)).rejects.toThrow('connection reset');
      expect(await service.load(ORG_A)).toEqual(saved[ORG_A]);
    });
  });

  it('reads on every call outside a request or job context', async () => {
    await service.load(ORG_A);
    saved[ORG_A] = { platform: {}, org: {} };

    expect(await service.load(ORG_A)).toEqual({ platform: {}, org: {} });
  });
});
