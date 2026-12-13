import { Controller, Get, Req, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID, type UUID } from 'crypto';
import type { Request } from 'express';
import { ClsModule } from 'nestjs-cls';
import { ContextModule } from 'src/common/context/context.module';
import { ApplicationErrorFilter } from 'src/common/filters/application-error.filter';
import { appConfig } from 'src/config/app.config';
import {
  FeatureFlag,
  featuresConfig,
  settableFeaturesConfig,
} from 'src/config/features.config';
import { SurfaceScope } from 'src/config/surface-scope';
import { GetOfficeAddinManifestUseCase } from 'src/domain/office-addins/application/use-cases/get-office-addin-manifest/get-office-addin-manifest.use-case';
import { OfficeAddinsController } from 'src/domain/office-addins/presenters/http/office-addins.controller';
import { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';
import type { MeResponseDto } from 'src/iam/authentication/presenters/http/dtos/auth-response.dto';
import { MeResponseDtoMapper } from 'src/iam/authentication/presenters/http/mappers/me-response-dto.mapper';
import { RequireSurfaceScope } from 'src/iam/authorization/application/decorators/surface-scope.decorator';
import { SurfaceScopeGuard } from 'src/iam/authorization/application/guards/surface-scope.guard';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { PostgresFeatureFlagSettingsRepository } from 'src/iam/feature-flags/infrastructure/persistence/postgres/postgres-feature-flag-settings.repository';
import {
  createFeatureFlagTestDb,
  type FeatureFlagTestDb,
} from 'src/iam/feature-flags/infrastructure/persistence/postgres/testing/feature-flag-db.fixtures';
import type { SessionClient } from 'src/iam/sessions/domain/value-objects/session-client';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';

@Controller('pane')
class PaneController {
  constructor(private readonly meResponseDtoMapper: MeResponseDtoMapper) {}

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Get('threads')
  threads(): { threads: [] } {
    return { threads: [] };
  }

  @RequireSurfaceScope(SurfaceScope.SESSION)
  @Get('me')
  me(@Req() request: Request): Promise<MeResponseDto> {
    return this.meResponseDtoMapper.toDto(request.user as ActiveUser);
  }
}

describe('Excel add-in per org over HTTP', () => {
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
    await db.setOrgFlag(orgA, FeatureFlag.ExcelAddin, true);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    await db.clear();
  });

  afterAll(async () => {
    await db?.destroy();
  }, 30_000);

  async function startApp(excelEnv?: string): Promise<void> {
    const original = process.env;
    process.env = { ...original };
    if (excelEnv === undefined) delete process.env.FEATURE_EXCEL_ADDIN_ENABLED;
    else process.env.FEATURE_EXCEL_ADDIN_ENABLED = excelEnv;
    try {
      const module = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [appConfig, featuresConfig, settableFeaturesConfig],
          }),
          ClsModule.forRoot({ global: true, middleware: { mount: true } }),
          ContextModule,
          FeatureFlagsModule,
        ],
        controllers: [PaneController, OfficeAddinsController],
        providers: [
          MeResponseDtoMapper,
          GetOfficeAddinManifestUseCase,
          { provide: APP_GUARD, useClass: SurfaceScopeGuard },
          { provide: APP_FILTER, useClass: ApplicationErrorFilter },
        ],
      })
        .overrideProvider(FeatureFlagSettingsRepository)
        .useValue(new PostgresFeatureFlagSettingsRepository(db.txHost))
        .compile();
      app = module.createNestApplication({ logger: false });
      // Stands in for the JWT strategy: the headers name the signed-in
      // user's org and the client of the session.
      app.use((req: Request, _res: unknown, next: () => void) => {
        const orgId = req.headers['x-test-org'] as UUID | undefined;
        const client = req.headers['x-test-client'] as
          SessionClient | undefined;
        if (orgId) req.user = userOf(orgId, client ?? null);
        next();
      });
      await app.listen(0, '127.0.0.1');
      baseUrl = await app.getUrl();
    } finally {
      process.env = original;
    }
  }

  function userOf(orgId: UUID, client: SessionClient | null): ActiveUser {
    return new ActiveUser({
      id: randomUUID(),
      email: `pane@${orgId}.example`,
      emailVerified: true,
      role: UserRole.USER,
      systemRole: SystemRole.CUSTOMER,
      orgId,
      name: 'Sachbearbeitung',
      client,
    });
  }

  async function paneOf(orgId: UUID, client: SessionClient) {
    const headers = { 'x-test-org': orgId, 'x-test-client': client };
    const [threads, me] = await Promise.all([
      fetch(`${baseUrl}/pane/threads`, { headers }),
      fetch(`${baseUrl}/pane/me`, { headers }),
    ]);
    const { scopes } = (await me.json()) as MeResponseDto;
    return { threads: threads.status, scopes };
  }

  const manifestStatus = async () =>
    (await fetch(`${baseUrl}/office-addins/excel/manifest.xml`)).status;

  const signedIn = {
    threads: 200,
    scopes: expect.arrayContaining([SurfaceScope.CHAT]) as unknown,
  };
  const refused = { threads: 403, scopes: [SurfaceScope.SESSION] };

  it('serves the add-in only to the org that has Excel switched on, while the manifest loads for anyone', async () => {
    await startApp();

    expect(await paneOf(orgA, 'excel')).toEqual(signedIn);
    expect(await paneOf(orgB, 'excel')).toEqual(refused);
    expect(await manifestStatus()).toBe(200);
  });

  it('keeps Outlook open to an org without Excel', async () => {
    await startApp();

    expect(await paneOf(orgB, 'outlook')).toEqual(signedIn);
  });

  it('refuses the add-in to an org that switched Excel on and hides the manifest while server config switches Excel off', async () => {
    await startApp('false');

    expect(await paneOf(orgA, 'excel')).toEqual(refused);
    expect(await manifestStatus()).toBe(404);
  });
});
