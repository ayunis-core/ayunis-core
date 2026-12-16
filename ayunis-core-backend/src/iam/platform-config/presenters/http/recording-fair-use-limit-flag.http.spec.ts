import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID, type UUID } from 'crypto';
import type { Request } from 'express';
import { ClsModule } from 'nestjs-cls';
import { ContextModule } from 'src/common/context/context.module';
import {
  FeatureFlag,
  featuresConfig,
  settableFeaturesConfig,
} from 'src/config/features.config';
import { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { PostgresFeatureFlagSettingsRepository } from 'src/iam/feature-flags/infrastructure/persistence/postgres/postgres-feature-flag-settings.repository';
import {
  createFeatureFlagTestDb,
  type FeatureFlagTestDb,
} from 'src/iam/feature-flags/infrastructure/persistence/postgres/testing/feature-flag-db.fixtures';
import { GetAcademyMinimumModuleSecondsUseCase } from 'src/iam/platform-config/application/use-cases/get-academy-minimum-module-seconds/get-academy-minimum-module-seconds.use-case';
import { GetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/get-consumption-prices/get-consumption-prices.use-case';
import { GetCreditsPerEuroUseCase } from 'src/iam/platform-config/application/use-cases/get-credits-per-euro/get-credits-per-euro.use-case';
import { GetFairUseWindowsUseCase } from 'src/iam/platform-config/application/use-cases/get-fair-use-windows/get-fair-use-windows.use-case';
import { GetFairUseLimitsUseCase } from 'src/iam/platform-config/application/use-cases/get-fair-use-limits/get-fair-use-limits.use-case';
import { SetAcademyMinimumModuleSecondsUseCase } from 'src/iam/platform-config/application/use-cases/set-academy-minimum-module-seconds/set-academy-minimum-module-seconds.use-case';
import { SetAppAlertUseCase } from 'src/iam/platform-config/application/use-cases/set-app-alert/set-app-alert.use-case';
import { SetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/set-consumption-prices/set-consumption-prices.use-case';
import { SetCreditsPerEuroUseCase } from 'src/iam/platform-config/application/use-cases/set-credits-per-euro/set-credits-per-euro.use-case';
import { SetFairUseLimitUseCase } from 'src/iam/platform-config/application/use-cases/set-fair-use-limit/set-fair-use-limit.use-case';
import { SetImageFairUseLimitUseCase } from 'src/iam/platform-config/application/use-cases/set-image-fair-use-limit/set-image-fair-use-limit.use-case';
import { SetFairUseWindowsUseCase } from 'src/iam/platform-config/application/use-cases/set-fair-use-windows/set-fair-use-windows.use-case';
import { SetRecordingFairUseLimitUseCase } from 'src/iam/platform-config/application/use-cases/set-recording-fair-use-limit/set-recording-fair-use-limit.use-case';
import type { FairUseLimitsByTier } from 'src/iam/platform-config/domain/fair-use-limits';
import { UserRole } from 'src/common/context/role.object';
import { SystemRole } from 'src/common/context/system-role.enum';
import { SuperAdminPlatformConfigController } from './super-admin-platform-config.controller';

const HOUR_MS = 60 * 60 * 1000;
const STORED_LIMITS: FairUseLimitsByTier = {
  zero: { limit: 1_000_000, windowMs: 3 * HOUR_MS },
  low: { limit: 1000, windowMs: 3 * HOUR_MS },
  medium: { limit: 200, windowMs: 3 * HOUR_MS },
  high: { limit: 50, windowMs: 3 * HOUR_MS },
  images: { limit: 10, windowMs: 24 * HOUR_MS },
  recordings: { limit: 5, windowMs: HOUR_MS },
};

describe('recording fair-use limit and the recordings flag over HTTP', () => {
  const setRecordingFairUseLimit = { execute: jest.fn() };
  let db: FeatureFlagTestDb;
  let app: INestApplication | undefined;
  let baseUrl: string;
  let superAdminOrg: UUID;

  beforeAll(async () => {
    db = await createFeatureFlagTestDb();
  }, 30_000);

  beforeEach(async () => {
    setRecordingFairUseLimit.execute.mockReset().mockResolvedValue(undefined);
    superAdminOrg = await db.createOrg();
    // The platform has Recordings on; only the super admin's own org is the exception.
    await db.setPlatformFlag(FeatureFlag.Recordings, true);
    await db.setOrgFlag(superAdminOrg, FeatureFlag.Recordings, false);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    await db.clear();
  });

  afterAll(async () => {
    await db?.destroy();
  }, 30_000);

  async function startApp(recordingsEnv?: string): Promise<void> {
    const original = process.env;
    process.env = { ...original };
    if (recordingsEnv === undefined) {
      delete process.env.FEATURE_RECORDINGS_ENABLED;
    } else {
      process.env.FEATURE_RECORDINGS_ENABLED = recordingsEnv;
    }
    const unused = { execute: jest.fn() };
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
        controllers: [SuperAdminPlatformConfigController],
        providers: [
          {
            provide: GetFairUseLimitsUseCase,
            useValue: { execute: () => Promise.resolve(STORED_LIMITS) },
          },
          {
            provide: SetRecordingFairUseLimitUseCase,
            useValue: setRecordingFairUseLimit,
          },
          ...[
            GetCreditsPerEuroUseCase,
            SetCreditsPerEuroUseCase,
            SetFairUseLimitUseCase,
            SetImageFairUseLimitUseCase,
            SetAppAlertUseCase,
            GetAcademyMinimumModuleSecondsUseCase,
            SetAcademyMinimumModuleSecondsUseCase,
            GetConsumptionPricesUseCase,
            SetConsumptionPricesUseCase,
            GetFairUseWindowsUseCase,
            SetFairUseWindowsUseCase,
          ].map((useCase) => ({ provide: useCase, useValue: unused })),
        ],
      })
        .overrideProvider(FeatureFlagSettingsRepository)
        .useValue(new PostgresFeatureFlagSettingsRepository(db.txHost))
        .compile();
      app = module.createNestApplication({ logger: false });
      app.useGlobalPipes(new ValidationPipe({ transform: true }));
      // Stands in for the JWT strategy: the super admin of superAdminOrg.
      app.use((req: Request, _res: unknown, next: () => void) => {
        req.user = new ActiveUser({
          id: randomUUID(),
          email: 'plattform@ayunis.example',
          emailVerified: true,
          role: UserRole.ADMIN,
          systemRole: SystemRole.SUPER_ADMIN,
          orgId: superAdminOrg,
          name: 'Plattformbetrieb',
        });
        next();
      });
      await app.listen(0, '127.0.0.1');
      baseUrl = await app.getUrl();
    } finally {
      process.env = original;
    }
  }

  async function recordingLimitAsSuperAdmin() {
    const [limits, change] = await Promise.all([
      fetch(`${baseUrl}/super-admin/platform-config/fair-use-limits`),
      fetch(`${baseUrl}/super-admin/platform-config/recording-fair-use-limit`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 8, windowMs: 2 * HOUR_MS }),
      }),
    ]);
    const { recordingsAvailable } = (await limits.json()) as {
      recordingsAvailable: boolean;
    };
    return {
      recordingsAvailable,
      change: change.status,
      stored: setRecordingFairUseLimit.execute.mock.calls.length > 0,
    };
  }

  it("lets a super admin set the limit while server config leaves recordings unset, though the super admin's own org has them off", async () => {
    await startApp();

    expect(await recordingLimitAsSuperAdmin()).toEqual({
      recordingsAvailable: true,
      change: 204,
      stored: true,
    });
  });

  it('hides the limit and refuses to change it while server config switches recordings off', async () => {
    await db.setOrgFlag(await db.createOrg(), FeatureFlag.Recordings, true);
    await startApp('false');

    expect(await recordingLimitAsSuperAdmin()).toEqual({
      recordingsAvailable: false,
      change: 404,
      stored: false,
    });
  });
});
