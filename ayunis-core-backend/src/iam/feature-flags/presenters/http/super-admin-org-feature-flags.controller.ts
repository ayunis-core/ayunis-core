import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { GetOrgFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/get-org-feature-flags/get-org-feature-flags.query';
import { GetOrgFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/get-org-feature-flags/get-org-feature-flags.use-case';
import { SetOrgFeatureFlagCommand } from 'src/iam/feature-flags/application/use-cases/set-org-feature-flag/set-org-feature-flag.command';
import { SetOrgFeatureFlagUseCase } from 'src/iam/feature-flags/application/use-cases/set-org-feature-flag/set-org-feature-flag.use-case';
import { SystemRole } from 'src/common/context/system-role.enum';
import { FeatureFlagParamsDto } from 'src/iam/feature-flags/presenters/http/dtos/feature-flag-params.dto';
import { OrgFeatureFlagResponseDto } from 'src/iam/feature-flags/presenters/http/dtos/org-feature-flag-response.dto';
import { SetFeatureFlagRequestDto } from 'src/iam/feature-flags/presenters/http/dtos/set-feature-flag-request.dto';

@ApiTags('Super Admin Feature Flags')
@Controller('super-admin/orgs/:orgId/feature-flags')
@SystemRoles(SystemRole.SUPER_ADMIN)
export class SuperAdminOrgFeatureFlagsController {
  constructor(
    private readonly getOrgFeatureFlagsUseCase: GetOrgFeatureFlagsUseCase,
    private readonly setOrgFeatureFlagUseCase: SetOrgFeatureFlagUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get the setting of every settable feature flag for an org',
    description:
      'Per flag: its server config, platform setting and org setting, and the resulting state for the org with the level that decided it. Super admin only.',
  })
  @ApiOkResponse({ type: [OrgFeatureFlagResponseDto] })
  @ApiForbiddenResponse({ description: 'Not a super admin' })
  @ApiNotFoundResponse({ description: 'No org has this ID (ORG_NOT_FOUND)' })
  async getOrgFeatureFlags(
    @Param('orgId', ParseUUIDPipe) orgId: UUID,
  ): Promise<OrgFeatureFlagResponseDto[]> {
    const flags = await this.getOrgFeatureFlagsUseCase.execute(
      new GetOrgFeatureFlagsQuery(orgId),
    );
    return flags.map(({ flag, server, platform, org, enabled, source }) => ({
      flag,
      serverSetting: server,
      platformSetting: platform,
      orgSetting: org,
      enabled,
      source,
    }));
  }

  @Put(':flag')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the org setting of a feature flag',
    description:
      'On, Off, or null for Inherit: the org follows the platform setting again. Applies to the org from its next request on. Super admin only.',
  })
  @ApiNoContentResponse({ description: 'The org setting was saved' })
  @ApiBadRequestResponse({ description: 'Unknown flag or invalid value' })
  @ApiForbiddenResponse({ description: 'Not a super admin' })
  @ApiNotFoundResponse({ description: 'No org has this ID (ORG_NOT_FOUND)' })
  @ApiConflictResponse({
    description:
      'Server config sets the flag, so an org setting would have no effect',
  })
  async setOrgFeatureFlag(
    @Param('orgId', ParseUUIDPipe) orgId: UUID,
    @Param() { flag }: FeatureFlagParamsDto,
    @Body() { enabled }: SetFeatureFlagRequestDto,
  ): Promise<void> {
    await this.setOrgFeatureFlagUseCase.execute(
      new SetOrgFeatureFlagCommand(orgId, flag, enabled),
    );
  }
}
