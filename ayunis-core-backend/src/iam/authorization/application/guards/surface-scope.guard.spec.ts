import { createLoggerMock } from 'src/common/testing/logger.mock';
import type { ExecutionContext } from '@nestjs/common';
import { Controller, Get, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UUID } from 'crypto';
import { SurfaceScopeGuard } from './surface-scope.guard';
import {
  RequireSurfaceScope,
  SURFACE_SCOPE_KEY,
} from 'src/iam/authorization/application/decorators/surface-scope.decorator';
import { SurfaceScope } from 'src/config/surface-scope';
import { ClientNotAllowedError } from 'src/iam/authorization/application/authorization.errors';
import { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';
import type { SessionClient } from 'src/iam/sessions/domain/value-objects/session-client';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { FeatureFlag, featuresConfig } from 'src/config/features.config';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/testing/feature-flags.fixtures';
import { GetFeatureTogglesUseCase } from 'src/iam/feature-flags/application/use-cases/get-feature-toggles/get-feature-toggles.use-case';

createLoggerMock();

@Controller('fixture')
class FixtureController {
  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Get('marked')
  marked() {}

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Get('new-chat-operation')
  newChatOperation() {}

  @RequireSurfaceScope(SurfaceScope.SESSION)
  @Get('session')
  session() {}

  @RequireSurfaceScope(SurfaceScope.ARTIFACTS_READ)
  @Get('artifacts')
  artifacts() {}

  @SetMetadata(SURFACE_SCOPE_KEY, 'ungranted-test-scope')
  @Get('ungranted')
  ungranted() {}

  @Get('unmarked')
  unmarked() {}
}

const STADT_A = '5f0c6a10-1a2b-4c3d-8e4f-000000000001' as UUID;
const STADT_B = '5f0c6a10-1a2b-4c3d-8e4f-000000000002' as UUID;

function principal(
  id: string,
  orgId: UUID,
  client: SessionClient | null,
): ActiveUser {
  return new ActiveUser({
    id: id as UUID,
    email: `${id}@stadt.example`,
    emailVerified: true,
    role: UserRole.USER,
    systemRole: SystemRole.CUSTOMER,
    orgId,
    name: id,
    client,
  });
}

const webUser = principal('web-user', STADT_A, null);
const paneUser = principal('pane-user', STADT_A, 'outlook');
const otherOrgPaneUser = principal('other-pane-user', STADT_B, 'outlook');
const excelUser = principal('excel-user', STADT_A, 'excel');
const otherOrgExcelUser = principal('other-excel-user', STADT_B, 'excel');

function contextFor(
  handler: keyof FixtureController,
  user: ActiveUser | undefined,
): ExecutionContext {
  const request = {
    user,
    method: 'GET',
    url: `/api/fixture/${handler}`,
    socket: {},
  };
  return {
    getHandler: () => FixtureController.prototype[handler],
    getClass: () => FixtureController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe(SurfaceScopeGuard.name, () => {
  // Only Stadt A has the Excel add-in switched on.
  const guard = new SurfaceScopeGuard(
    new Reflector(),
    new GetFeatureTogglesUseCase(
      createResolveFeatureFlagsUseCase({ [STADT_A]: [FeatureFlag.ExcelAddin] }),
      featuresConfig(),
    ),
  );

  it.each([
    ['a pane user', paneUser],
    ['a pane user of another organisation', otherOrgPaneUser],
  ])('denies %s on a route not marked for the surface', async (_case, user) => {
    await expect(
      guard.canActivate(contextFor('unmarked', user)),
    ).rejects.toThrow(ClientNotAllowedError);
  });

  it.each([
    ['a pane user', paneUser],
    ['a pane user of another organisation', otherOrgPaneUser],
  ])('allows %s on a route marked for the surface', async (_case, user) => {
    await expect(guard.canActivate(contextFor('marked', user))).resolves.toBe(
      true,
    );
  });

  it('accepts a new operation that requires a scope already granted to the surface', async () => {
    await expect(
      guard.canActivate(contextFor('newChatOperation', paneUser)),
    ).resolves.toBe(true);
  });

  it('denies a route requiring a scope the surface does not have', async () => {
    await expect(
      guard.canActivate(contextFor('ungranted', paneUser)),
    ).rejects.toThrow(ClientNotAllowedError);
  });

  it('allows Excel sessions of an organisation without the add-in to use shared session cleanup only', async () => {
    await expect(
      guard.canActivate(contextFor('session', otherOrgExcelUser)),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(contextFor('marked', otherOrgExcelUser)),
    ).rejects.toThrow(ClientNotAllowedError);
  });

  it('allows declared Excel operations to an organisation with the add-in switched on', async () => {
    await expect(
      guard.canActivate(contextFor('marked', excelUser)),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(contextFor('artifacts', excelUser)),
    ).resolves.toBe(true);
  });

  it('keeps artifact reads unavailable to Outlook', async () => {
    await expect(
      guard.canActivate(contextFor('artifacts', paneUser)),
    ).rejects.toThrow(ClientNotAllowedError);
  });

  it.each(['marked', 'ungranted', 'unmarked'] as const)(
    'leaves a browser session of the same organisation untouched on the %s route',
    async (handler) => {
      await expect(
        guard.canActivate(contextFor(handler, webUser)),
      ).resolves.toBe(true);
    },
  );

  it('leaves unauthenticated requests to the other guards', async () => {
    await expect(
      guard.canActivate(contextFor('unmarked', undefined)),
    ).resolves.toBe(true);
  });
});
