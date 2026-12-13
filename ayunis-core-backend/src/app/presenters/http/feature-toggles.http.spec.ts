import { Controller, Get, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID, type UUID } from 'crypto';
import type { Request } from 'express';
import { ClsModule } from 'nestjs-cls';
import { IsCloudUseCase } from 'src/app/application/use-cases/is-cloud/is-cloud.use-case';
import { IsRegistrationDisabledUseCase } from 'src/app/application/use-cases/is-registration-disabled/is-registration-disabled.use-case';
import { GetFrontendRuntimeConfigUseCase } from 'src/app/application/use-cases/get-frontend-runtime-config/get-frontend-runtime-config.use-case';
import { ContextModule } from 'src/common/context/context.module';
import {
  FeatureFlag,
  featuresConfig,
  settableFeaturesConfig,
} from 'src/config/features.config';
import { UserContextInterceptor } from 'src/iam/authentication/infrastructure/adapters/interceptors/user-context.interceptor';
import { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';
import { RequireFeature } from 'src/iam/feature-flags/application/guards/feature.guard';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { PostgresFeatureFlagSettingsRepository } from 'src/iam/feature-flags/infrastructure/persistence/postgres/postgres-feature-flag-settings.repository';
import {
  createFeatureFlagTestDb,
  type FeatureFlagTestDb,
} from 'src/iam/feature-flags/infrastructure/persistence/postgres/testing/feature-flag-db.fixtures';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { AppController } from './app.controller';

@Controller('recordings-area')
@RequireFeature(FeatureFlag.Recordings)
class RecordingsAreaController {
  @Get()
  open(): { open: true } {
    return { open: true };
  }
}

@Controller('release-notes-area')
@RequireFeature(FeatureFlag.ReleaseNotes)
class ReleaseNotesAreaController {
  @Get()
  open(): { open: true } {
    return { open: true };
  }
}

type Env = Partial<
  Record<
    'FEATURE_RECORDINGS_ENABLED' | 'ANNOUNCABLE_ORG_ID' | 'MISTRAL_API_KEY',
    string
  >
>;

describe('per-org feature flags over HTTP', () => {
  let db: FeatureFlagTestDb;
  let app: INestApplication | undefined;
  let baseUrl: string;
  let orgA: UUID;
  let orgB: UUID;

  beforeAll(async () => {
    db = await createFeatureFlagTestDb();
  }, 30_000);

  beforeEach(async () => {
    orgA = await db.createOrg();
    orgB = await db.createOrg();
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    await db.clear();
  });

  afterAll(async () => {
    await db?.destroy();
  }, 30_000);

  async function startApp(env: Env = {}): Promise<void> {
    const original = process.env;
    process.env = { ...original };
    for (const name of [
      'FEATURE_RECORDINGS_ENABLED',
      'ANNOUNCABLE_ORG_ID',
      'MISTRAL_API_KEY',
    ] as const) {
      if (env[name] === undefined) delete process.env[name];
      else process.env[name] = env[name];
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
        controllers: [
          AppController,
          RecordingsAreaController,
          ReleaseNotesAreaController,
        ],
        providers: [
          { provide: IsCloudUseCase, useValue: {} },
          { provide: IsRegistrationDisabledUseCase, useValue: {} },
          { provide: GetFrontendRuntimeConfigUseCase, useValue: {} },
          { provide: APP_INTERCEPTOR, useClass: UserContextInterceptor },
        ],
      })
        .overrideProvider(FeatureFlagSettingsRepository)
        .useValue(new PostgresFeatureFlagSettingsRepository(db.txHost))
        .compile();
      app = module.createNestApplication({ logger: false });
      // Stands in for the JWT strategy: the header names the signed-in org.
      app.use((req: Request, _res: unknown, next: () => void) => {
        const orgId = req.headers['x-test-org'] as UUID | undefined;
        if (orgId) req.user = userOf(orgId);
        next();
      });
      await app.listen(0, '127.0.0.1');
      baseUrl = await app.getUrl();
    } finally {
      process.env = original;
    }
  }

  function userOf(orgId: UUID): ActiveUser {
    return new ActiveUser({
      id: randomUUID(),
      email: `user@${orgId}.example`,
      emailVerified: true,
      role: UserRole.USER,
      systemRole: SystemRole.CUSTOMER,
      orgId,
      name: 'Sachbearbeitung',
    });
  }

  async function recordingsFor(orgId: UUID) {
    const headers = { 'x-test-org': orgId };
    const [area, toggles] = await Promise.all([
      fetch(`${baseUrl}/recordings-area`, { headers }),
      fetch(`${baseUrl}/feature-toggles`, { headers }),
    ]);
    const { recordingsEnabled } = (await toggles.json()) as {
      recordingsEnabled: boolean;
    };
    return { area: area.status, recordingsEnabled };
  }

  const allowed = { area: 200, recordingsEnabled: true };
  const refused = { area: 404, recordingsEnabled: false };

  it("opens Recordings only to the org that has it switched on, on the request after it's saved", async () => {
    await startApp();
    expect(await recordingsFor(orgA)).toEqual(refused);

    await db.setOrgFlag(orgA, FeatureFlag.Recordings, true);

    expect(await recordingsFor(orgA)).toEqual(allowed);
    expect(await recordingsFor(orgB)).toEqual(refused);
  });

  it('closes Recordings to the org that is an exception to the platform setting', async () => {
    await db.setPlatformFlag(FeatureFlag.Recordings, true);
    await db.setOrgFlag(orgB, FeatureFlag.Recordings, false);
    await startApp();

    expect(await recordingsFor(orgA)).toEqual(allowed);
    expect(await recordingsFor(orgB)).toEqual(refused);
  });

  it('keeps Recordings closed for an org that switched it on when the server switches it off', async () => {
    await db.setOrgFlag(orgA, FeatureFlag.Recordings, true);
    await startApp({ FEATURE_RECORDINGS_ENABLED: 'false' });

    expect(await recordingsFor(orgA)).toEqual(refused);
  });

  it('keeps Recordings open for an org that switched it off when the server switches it on', async () => {
    await db.setOrgFlag(orgA, FeatureFlag.Recordings, false);
    await startApp({ FEATURE_RECORDINGS_ENABLED: 'true' });

    expect(await recordingsFor(orgA)).toEqual(allowed);
  });

  it('answers 404 on a gated route without a signed-in user', async () => {
    await db.setPlatformFlag(FeatureFlag.Recordings, true);
    await startApp();

    expect((await fetch(`${baseUrl}/recordings-area`)).status).toBe(404);
  });

  it('gates a flag that is not settable by server config alone', async () => {
    await startApp({
      ANNOUNCABLE_ORG_ID: 'bbcb0cc9-f4b8-4e54-a2a7-bfcac8b98154',
    });
    const headers = { 'x-test-org': orgA };

    expect(
      (await fetch(`${baseUrl}/release-notes-area`, { headers })).status,
    ).toBe(200);
    expect(
      await (await fetch(`${baseUrl}/feature-toggles`, { headers })).json(),
    ).toMatchObject({ releaseNotesEnabled: true, voiceEnabled: false });
  });

  it('keeps read aloud off for an org that switched it on while voice is not configured', async () => {
    await db.setOrgFlag(orgA, FeatureFlag.ReadAloud, true);
    await startApp();

    expect(
      await (
        await fetch(`${baseUrl}/feature-toggles`, {
          headers: { 'x-test-org': orgA },
        })
      ).json(),
    ).toMatchObject({ readAloudEnabled: false });
  });
});
