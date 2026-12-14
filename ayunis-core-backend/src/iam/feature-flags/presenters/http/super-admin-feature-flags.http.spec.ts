import {
  Controller,
  Get,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID, type UUID } from 'crypto';
import type { Request } from 'express';
import { ClsModule } from 'nestjs-cls';
import { ContextModule } from 'src/common/context/context.module';
import { ApplicationErrorFilter } from 'src/common/filters/application-error.filter';
import {
  FeatureFlag,
  featuresConfig,
  settableFeaturesConfig,
} from 'src/config/features.config';
import { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';
import { SystemRolesGuard } from 'src/iam/authorization/application/guards/system-roles.guard';
import { RequireFeature } from 'src/iam/feature-flags/application/guards/feature.guard';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { PostgresFeatureFlagSettingsRepository } from 'src/iam/feature-flags/infrastructure/persistence/postgres/postgres-feature-flag-settings.repository';
import {
  createFeatureFlagTestDb,
  type FeatureFlagTestDb,
} from 'src/iam/feature-flags/infrastructure/persistence/postgres/testing/feature-flag-db.fixtures';
import { UserRole } from 'src/common/context/role.object';
import { SystemRole } from 'src/common/context/system-role.enum';
import type { OrgFeatureFlagResponseDto } from 'src/iam/feature-flags/presenters/http/dtos/org-feature-flag-response.dto';
import type { PlatformFeatureFlagResponseDto } from 'src/iam/feature-flags/presenters/http/dtos/platform-feature-flag-response.dto';

const CONNECTOR_KEY = '0123456789abcdef'.repeat(4);

/** Stands in for every endpoint gated on Recordings. */
@Controller('recordings')
class RecordingsStandInController {
  @RequireFeature(FeatureFlag.Recordings)
  @Get()
  list(): [] {
    return [];
  }
}

const principals = {
  superAdmin: { role: UserRole.ADMIN, systemRole: SystemRole.SUPER_ADMIN },
  orgAdmin: { role: UserRole.ADMIN, systemRole: SystemRole.CUSTOMER },
  regularUser: { role: UserRole.USER, systemRole: SystemRole.CUSTOMER },
};
type Principal = keyof typeof principals;

describe('super admin feature flags over HTTP', () => {
  let db: FeatureFlagTestDb;
  let app: INestApplication | undefined;
  let baseUrl: string;
  let superAdminOrg: UUID;
  let customerOrg: UUID;
  let otherCustomerOrg: UUID;

  beforeAll(async () => {
    db = await createFeatureFlagTestDb();
  }, 30_000);

  beforeEach(async () => {
    superAdminOrg = await db.createOrg();
    customerOrg = await db.createOrg();
    otherCustomerOrg = await db.createOrg();
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    await db.clear();
  });

  afterAll(async () => {
    await db?.destroy();
  }, 30_000);

  async function startApp(
    env: Record<string, string | undefined> = {},
  ): Promise<void> {
    const original = process.env;
    process.env = { ...original, MISTRAL_API_KEY: 'mistral-key' };
    for (const [name, value] of Object.entries({
      FEATURE_RECORDINGS_ENABLED: undefined,
      FEATURE_CONNECTORS_ENABLED: undefined,
      CONNECTOR_ENCRYPTION_KEY: CONNECTOR_KEY,
      ...env,
    })) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    try {
      const module = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [featuresConfig, settableFeaturesConfig],
          }),
          ClsModule.forRoot({ global: true, middleware: { mount: true } }),
          ContextModule,
          FeatureFlagsModule,
        ],
        controllers: [RecordingsStandInController],
        providers: [
          { provide: APP_GUARD, useClass: SystemRolesGuard },
          { provide: APP_FILTER, useClass: ApplicationErrorFilter },
        ],
      })
        .overrideProvider(FeatureFlagSettingsRepository)
        .useValue(new PostgresFeatureFlagSettingsRepository(db.txHost))
        .compile();
      app = module.createNestApplication({ logger: false });
      app.useGlobalPipes(
        new ValidationPipe({ whitelist: true, transform: true }),
      );
      // Stands in for the JWT strategy: the header names the principal.
      app.use((req: Request, _res: unknown, next: () => void) => {
        const principal = req.headers['x-test-principal'] as Principal;
        req.user = new ActiveUser({
          id: randomUUID(),
          email: `${principal}@ayunis.example`,
          emailVerified: true,
          ...principals[principal],
          orgId: principal === 'superAdmin' ? superAdminOrg : customerOrg,
          name: principal,
        });
        next();
      });
      await app.listen(0, '127.0.0.1');
      baseUrl = await app.getUrl();
    } finally {
      process.env = original;
    }
  }

  const call = (principal: Principal, path: string, init: RequestInit = {}) =>
    fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        'x-test-principal': principal,
      },
    });

  const setPlatform = (
    principal: Principal,
    flag: string,
    enabled: boolean | null,
  ) =>
    call(principal, `/super-admin/feature-flags/${flag}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    });

  async function platformFlag(
    flag: FeatureFlag,
  ): Promise<PlatformFeatureFlagResponseDto | undefined> {
    const response = await call('superAdmin', '/super-admin/feature-flags');
    const flags = (await response.json()) as PlatformFeatureFlagResponseDto[];
    return flags.find((entry) => entry.flag === flag);
  }

  const setOrg = (
    principal: Principal,
    orgId: string,
    flag: string,
    enabled: boolean | null,
  ) =>
    call(principal, `/super-admin/orgs/${orgId}/feature-flags/${flag}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    });

  async function orgFlag(
    orgId: UUID,
    flag: FeatureFlag,
  ): Promise<OrgFeatureFlagResponseDto | undefined> {
    const response = await call(
      'superAdmin',
      `/super-admin/orgs/${orgId}/feature-flags`,
    );
    expect(response.status).toBe(200);
    const flags = (await response.json()) as OrgFeatureFlagResponseDto[];
    return flags.find((entry) => entry.flag === flag);
  }

  const recordingsStatus = async () =>
    (await call('regularUser', '/recordings')).status;

  it.each(['orgAdmin', 'regularUser'] as const)(
    'refuses the platform settings to an %s, who can neither read nor change them',
    async (principal) => {
      await startApp();

      expect((await call(principal, '/super-admin/feature-flags')).status).toBe(
        403,
      );
      expect(
        (await setPlatform(principal, FeatureFlag.Recordings, true)).status,
      ).toBe(403);
      expect(await recordingsStatus()).toBe(404);
      expect(await platformFlag(FeatureFlag.Recordings)).toMatchObject({
        platformSetting: null,
      });
    },
  );

  it('turns a flag on for every org without its own setting from the next request on, and off again on Default', async () => {
    await startApp();
    const orgWithOwnSetting = superAdminOrg;
    await db.setOrgFlag(orgWithOwnSetting, FeatureFlag.Recordings, false);
    expect(await recordingsStatus()).toBe(404);

    expect(
      (await setPlatform('superAdmin', FeatureFlag.Recordings, true)).status,
    ).toBe(204);

    expect(await platformFlag(FeatureFlag.Recordings)).toEqual({
      flag: FeatureFlag.Recordings,
      serverSetting: null,
      platformSetting: true,
      enabled: true,
      source: 'platform',
    });
    expect(await recordingsStatus()).toBe(200);
    expect((await call('superAdmin', '/recordings')).status).toBe(404);

    expect(
      (await setPlatform('superAdmin', FeatureFlag.Recordings, null)).status,
    ).toBe(204);

    expect(await platformFlag(FeatureFlag.Recordings)).toEqual({
      flag: FeatureFlag.Recordings,
      serverSetting: null,
      platformSetting: null,
      enabled: false,
      source: 'default',
    });
    expect(await recordingsStatus()).toBe(404);
  });

  it.each([
    ['false', false],
    ['true', true],
  ])(
    'locks a flag that server config sets to %s and refuses to save a platform setting for it',
    async (env, server) => {
      await startApp({ FEATURE_RECORDINGS_ENABLED: env });

      for (const enabled of [true, false, null]) {
        const response = await setPlatform(
          'superAdmin',
          FeatureFlag.Recordings,
          enabled,
        );
        expect(response.status).toBe(409);
        expect(await response.json()).toMatchObject({
          code: 'FEATURE_FLAG_SET_BY_SERVER_CONFIG',
        });
      }
      expect(await platformFlag(FeatureFlag.Recordings)).toEqual({
        flag: FeatureFlag.Recordings,
        serverSetting: server,
        platformSetting: null,
        enabled: server,
        source: 'server',
      });
    },
  );

  it('locks connectors off without an encryption key, and lets them be set with one', async () => {
    await startApp({ CONNECTOR_ENCRYPTION_KEY: undefined });

    expect(
      (await setPlatform('superAdmin', FeatureFlag.Connectors, true)).status,
    ).toBe(409);
    expect(await platformFlag(FeatureFlag.Connectors)).toMatchObject({
      serverSetting: false,
      enabled: false,
      source: 'server',
    });

    await app?.close();
    await startApp();

    expect(
      (await setPlatform('superAdmin', FeatureFlag.Connectors, true)).status,
    ).toBe(204);
    expect(await platformFlag(FeatureFlag.Connectors)).toMatchObject({
      serverSetting: null,
      enabled: true,
      source: 'platform',
    });
  });

  it.each([FeatureFlag.Voice, 'unknownEnabled'])(
    'rejects %s, which is not a settable flag',
    async (flag) => {
      await startApp();

      expect((await setPlatform('superAdmin', flag, true)).status).toBe(400);
    },
  );

  it.each(['orgAdmin', 'regularUser'] as const)(
    'refuses the org settings to an %s, of its own org and of any other, who can neither read nor change them',
    async (principal) => {
      await startApp();

      for (const orgId of [customerOrg, otherCustomerOrg]) {
        expect(
          (await call(principal, `/super-admin/orgs/${orgId}/feature-flags`))
            .status,
        ).toBe(403);
        expect(
          (await setOrg(principal, orgId, FeatureFlag.Recordings, true)).status,
        ).toBe(403);
        expect(await orgFlag(orgId, FeatureFlag.Recordings)).toMatchObject({
          orgSetting: null,
        });
      }
      expect(await recordingsStatus()).toBe(404);
    },
  );

  it('turns a flag on for one org only, as an exception to the platform setting, and Inherit makes the org follow the platform again', async () => {
    await startApp();
    await db.setPlatformFlag(FeatureFlag.Recordings, false);
    expect(await recordingsStatus()).toBe(404);

    expect(
      (await setOrg('superAdmin', customerOrg, FeatureFlag.Recordings, true))
        .status,
    ).toBe(204);

    expect(await orgFlag(customerOrg, FeatureFlag.Recordings)).toEqual({
      flag: FeatureFlag.Recordings,
      serverSetting: null,
      platformSetting: false,
      orgSetting: true,
      enabled: true,
      source: 'org',
    });
    expect(await recordingsStatus()).toBe(200);
    expect((await call('superAdmin', '/recordings')).status).toBe(404);
    expect(await orgFlag(otherCustomerOrg, FeatureFlag.Recordings)).toEqual({
      flag: FeatureFlag.Recordings,
      serverSetting: null,
      platformSetting: false,
      orgSetting: null,
      enabled: false,
      source: 'platform',
    });

    expect(
      (await setOrg('superAdmin', customerOrg, FeatureFlag.Recordings, null))
        .status,
    ).toBe(204);

    expect(await orgFlag(customerOrg, FeatureFlag.Recordings)).toMatchObject({
      orgSetting: null,
      enabled: false,
      source: 'platform',
    });
    expect(await recordingsStatus()).toBe(404);

    expect(
      (await setOrg('superAdmin', customerOrg, FeatureFlag.Recordings, true))
        .status,
    ).toBe(204);
    expect(await recordingsStatus()).toBe(200);
  });

  it.each([
    ['false', false],
    ['true', true],
  ])(
    'locks the org setting of a flag that server config sets to %s, which wins over a saved org setting',
    async (env, server) => {
      await db.setOrgFlag(customerOrg, FeatureFlag.Recordings, !server);
      await startApp({ FEATURE_RECORDINGS_ENABLED: env });

      for (const enabled of [true, false, null]) {
        const response = await setOrg(
          'superAdmin',
          customerOrg,
          FeatureFlag.Recordings,
          enabled,
        );
        expect(response.status).toBe(409);
        expect(await response.json()).toMatchObject({
          code: 'FEATURE_FLAG_SET_BY_SERVER_CONFIG',
        });
      }
      expect(await orgFlag(customerOrg, FeatureFlag.Recordings)).toEqual({
        flag: FeatureFlag.Recordings,
        serverSetting: server,
        platformSetting: null,
        orgSetting: !server,
        enabled: server,
        source: 'server',
      });
      expect(await recordingsStatus()).toBe(server ? 200 : 404);
    },
  );

  it('answers 404 for an org that does not exist and 400 for an org ID that is not one', async () => {
    await startApp();
    const deletedOrg = await db.createOrg();
    await db.deleteOrg(deletedOrg);

    const missing = await call(
      'superAdmin',
      `/super-admin/orgs/${deletedOrg}/feature-flags`,
    );
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: 'ORG_NOT_FOUND' });
    for (const enabled of [true, null]) {
      expect(
        (
          await setOrg(
            'superAdmin',
            deletedOrg,
            FeatureFlag.Recordings,
            enabled,
          )
        ).status,
      ).toBe(404);
    }
    expect(
      (await call('superAdmin', '/super-admin/orgs/not-an-org/feature-flags'))
        .status,
    ).toBe(400);
  });

  it.each([FeatureFlag.Voice, 'unknownEnabled'])(
    'rejects %s for an org, which is not a settable flag',
    async (flag) => {
      await startApp();

      expect((await setOrg('superAdmin', customerOrg, flag, true)).status).toBe(
        400,
      );
    },
  );
});
