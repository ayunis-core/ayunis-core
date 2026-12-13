import { RequireManualSubscriptionEditing } from 'src/iam/subscriptions/application/guards/manual-subscription-edit.guard';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  Post,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UUID } from 'crypto';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { SystemRole } from 'src/common/context/system-role.enum';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import { AddonType } from 'src/iam/addons/domain/value-objects/addon-type.enum';
import { ListOrgAddonsUseCase } from 'src/iam/addons/application/use-cases/list-org-addons/list-org-addons.use-case';
import { ListOrgAddonsQuery } from 'src/iam/addons/application/use-cases/list-org-addons/list-org-addons.query';
import { ActivateAddonUseCase } from 'src/iam/addons/application/use-cases/activate-addon/activate-addon.use-case';
import { ActivateAddonCommand } from 'src/iam/addons/application/use-cases/activate-addon/activate-addon.command';
import { DeactivateAddonUseCase } from 'src/iam/addons/application/use-cases/deactivate-addon/deactivate-addon.use-case';
import { DeactivateAddonCommand } from 'src/iam/addons/application/use-cases/deactivate-addon/deactivate-addon.command';
import { AddonStatusResponseDto } from 'src/iam/addons/presenters/http/dtos/addon-status-response.dto';

@RequireManualSubscriptionEditing(AddonType.AYUNIS_CORE_ACADEMY)
@ApiTags('Super Admin Addons')
@Controller('super-admin/addons')
@SystemRoles(SystemRole.SUPER_ADMIN)
export class SuperAdminAddonsController {
  private readonly logger = new Logger(SuperAdminAddonsController.name);

  constructor(
    private readonly listOrgAddonsUseCase: ListOrgAddonsUseCase,
    private readonly activateAddonUseCase: ActivateAddonUseCase,
    private readonly deactivateAddonUseCase: DeactivateAddonUseCase,
  ) {}

  @Get(':orgId')
  @ApiOperation({
    summary: 'List all add-ons with their active state for an organization',
  })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  @ApiResponse({ status: HttpStatus.OK, type: [AddonStatusResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Not authorized as super admin' })
  async list(@Param('orgId') orgId: UUID): Promise<AddonStatusResponseDto[]> {
    this.logger.log({ orgId }, 'list');

    const statuses = await this.listOrgAddonsUseCase.execute(
      new ListOrgAddonsQuery(orgId),
    );
    return statuses.map((status) => this.toDto(status));
  }

  @Post(':orgId/:type')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Activate an add-on for an organization' })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  @ApiParam({ name: 'type', enum: AddonType })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Add-on active' })
  @ApiUnauthorizedResponse({ description: 'Not authorized as super admin' })
  async activate(
    @Param('orgId') orgId: UUID,
    @Param('type', new ParseEnumPipe(AddonType)) type: AddonType,
    @CurrentUser(UserProperty.ID) userId: UUID,
  ): Promise<void> {
    this.logger.log({ orgId, type }, 'activate');

    await this.activateAddonUseCase.execute(
      new ActivateAddonCommand(orgId, type, userId),
    );
  }

  @Delete(':orgId/:type')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deactivate an add-on for an organization' })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  @ApiParam({ name: 'type', enum: AddonType })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Add-on inactive',
  })
  @ApiUnauthorizedResponse({ description: 'Not authorized as super admin' })
  async deactivate(
    @Param('orgId') orgId: UUID,
    @Param('type', new ParseEnumPipe(AddonType)) type: AddonType,
    @CurrentUser(UserProperty.ID) userId: UUID,
  ): Promise<void> {
    this.logger.log({ orgId, type }, 'deactivate');

    await this.deactivateAddonUseCase.execute(
      new DeactivateAddonCommand(orgId, type, userId),
    );
  }

  private toDto(status: {
    type: AddonType;
    active: boolean;
  }): AddonStatusResponseDto {
    return {
      type: status.type,
      active: status.active,
    };
  }
}
