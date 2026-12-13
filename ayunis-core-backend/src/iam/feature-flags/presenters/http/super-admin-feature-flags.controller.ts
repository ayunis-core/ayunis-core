import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { GetPlatformFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/get-platform-feature-flags/get-platform-feature-flags.use-case';
import { SetPlatformFeatureFlagCommand } from 'src/iam/feature-flags/application/use-cases/set-platform-feature-flag/set-platform-feature-flag.command';
import { SetPlatformFeatureFlagUseCase } from 'src/iam/feature-flags/application/use-cases/set-platform-feature-flag/set-platform-feature-flag.use-case';
import { SystemRole } from 'src/common/context/system-role.enum';
import { FeatureFlagParamsDto } from 'src/iam/feature-flags/presenters/http/dtos/feature-flag-params.dto';
import { PlatformFeatureFlagResponseDto } from 'src/iam/feature-flags/presenters/http/dtos/platform-feature-flag-response.dto';
import { SetFeatureFlagRequestDto } from 'src/iam/feature-flags/presenters/http/dtos/set-feature-flag-request.dto';

@ApiTags('Super Admin Feature Flags')
@Controller('super-admin/feature-flags')
@SystemRoles(SystemRole.SUPER_ADMIN)
export class SuperAdminFeatureFlagsController {
  constructor(
    private readonly getPlatformFeatureFlagsUseCase: GetPlatformFeatureFlagsUseCase,
    private readonly setPlatformFeatureFlagUseCase: SetPlatformFeatureFlagUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get the platform setting of every settable feature flag',
    description:
      'Per flag: its server config, its platform setting and the resulting state for every org without its own setting. Super admin only.',
  })
  @ApiOkResponse({ type: [PlatformFeatureFlagResponseDto] })
  @ApiForbiddenResponse({ description: 'Not a super admin' })
  async getPlatformFeatureFlags(): Promise<PlatformFeatureFlagResponseDto[]> {
    const flags = await this.getPlatformFeatureFlagsUseCase.execute();
    return flags.map(({ flag, server, platform, enabled, source }) => ({
      flag,
      serverSetting: server,
      platformSetting: platform,
      enabled,
      source,
    }));
  }

  @Put(':flag')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the platform setting of a feature flag',
    description:
      'On, Off, or null for Default. Applies from the next request on to every org without its own setting. Super admin only.',
  })
  @ApiNoContentResponse({ description: 'The platform setting was saved' })
  @ApiBadRequestResponse({ description: 'Unknown flag or invalid value' })
  @ApiForbiddenResponse({ description: 'Not a super admin' })
  @ApiConflictResponse({
    description:
      'Server config sets the flag, so a platform setting would have no effect',
  })
  async setPlatformFeatureFlag(
    @Param() { flag }: FeatureFlagParamsDto,
    @Body() { enabled }: SetFeatureFlagRequestDto,
  ): Promise<void> {
    await this.setPlatformFeatureFlagUseCase.execute(
      new SetPlatformFeatureFlagCommand(flag, enabled),
    );
  }
}
