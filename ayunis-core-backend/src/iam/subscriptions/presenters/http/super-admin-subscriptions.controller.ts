import { RequireManualSubscriptionEditing } from 'src/iam/subscriptions/application/guards/manual-subscription-edit.guard';
import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Put,
  Param,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiExtraModels,
  getSchemaPath,
  ApiUnauthorizedResponse,
  ApiInternalServerErrorResponse,
} from '@nestjs/swagger';
import { UUID } from 'crypto';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import { GetLatestSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/get-latest-subscription/get-latest-subscription.use-case';
import { GetLatestSubscriptionQuery } from 'src/iam/subscriptions/application/use-cases/get-latest-subscription/get-latest-subscription.query';
import { ListOrgSubscriptionsUseCase } from 'src/iam/subscriptions/application/use-cases/list-org-subscriptions/list-org-subscriptions.use-case';
import { ListOrgSubscriptionsQuery } from 'src/iam/subscriptions/application/use-cases/list-org-subscriptions/list-org-subscriptions.query';
import { CreateSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/create-subscription/create-subscription.use-case';
import { ChangeSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/change-subscription/change-subscription.use-case';
import { CancelSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/cancel-subscription/cancel-subscription.use-case';
import { CancelSubscriptionCommand } from 'src/iam/subscriptions/application/use-cases/cancel-subscription/cancel-subscription.command';
import { UncancelSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/uncancel-subscription/uncancel-subscription.use-case';
import { UncancelSubscriptionCommand } from 'src/iam/subscriptions/application/use-cases/uncancel-subscription/uncancel-subscription.command';
import {
  SubscriptionResponseDto,
  SubscriptionResponseDtoNullable,
} from 'src/iam/subscriptions/presenters/http/dtos/subscription-response.dto';
import { CreateSubscriptionRequestDto } from 'src/iam/subscriptions/presenters/http/dtos/create-subscription-request.dto';
import { ChangeSubscriptionRequestDto } from 'src/iam/subscriptions/presenters/http/dtos/change-subscription-request.dto';
import { ActiveSubscriptionResponseDto } from 'src/iam/subscriptions/presenters/http/dtos/active-subscription-response.dto';
import { SubscriptionResponseMapper } from './mappers/subscription-response.mapper';
import { OrgIdParam } from 'src/iam/subscriptions/presenters/http/decorators/super-admin-subscriptions.decorators';
import {
  toCreateCommand,
  toChangeCommand,
  toBillingInfoParams,
} from 'src/iam/subscriptions/presenters/http/mappers/super-admin-subscription.mapper';

import { UpdateSeatsCommand } from 'src/iam/subscriptions/application/use-cases/update-seats/update-seats.command';
import { UpdateSeatsDto } from 'src/iam/subscriptions/presenters/http/dtos/update-seats.dto';
import { UpdateSeatsWithAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/update-seats-with-allocation-lock/update-seats-with-allocation-lock.use-case';
import { UpdateBillingInfoDto } from 'src/iam/subscriptions/presenters/http/dtos/update-billing-info.dto';
import { UpdateBillingInfoUseCase } from 'src/iam/subscriptions/application/use-cases/update-billing-info/update-billing-info.use-case';
import { UpdateBillingInfoCommand } from 'src/iam/subscriptions/application/use-cases/update-billing-info/update-billing-info.command';
import { UpdateStartDateUseCase } from 'src/iam/subscriptions/application/use-cases/update-start-date/update-start-date.use-case';
import { UpdateStartDateCommand } from 'src/iam/subscriptions/application/use-cases/update-start-date/update-start-date.command';
import { UpdateMonthlyCreditsUseCase } from 'src/iam/subscriptions/application/use-cases/update-monthly-credits/update-monthly-credits.use-case';
import { UpdateMonthlyCreditsCommand } from 'src/iam/subscriptions/application/use-cases/update-monthly-credits/update-monthly-credits.command';
import { UpdateMonthlyCreditsDto } from 'src/iam/subscriptions/presenters/http/dtos/update-monthly-credits.dto';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { SystemRole } from 'src/common/context/system-role.enum';
import { SubscriptionNotFoundError } from 'src/iam/subscriptions/application/subscription.errors';
import { UpdateStartDateDto } from 'src/iam/subscriptions/presenters/http/dtos/update-start-date.dto';
import {
  OrgSubscriptionHistoryItemDto,
  OrgSubscriptionsResponseDto,
} from 'src/iam/subscriptions/presenters/http/dtos/org-subscriptions-response.dto';

const UNAUTHORIZED_DESCRIPTION =
  'User not authenticated or not authorized as super admin';
const INTERNAL_ERROR_DESCRIPTION = 'Internal server error';

@RequireManualSubscriptionEditing()
@ApiTags('Super Admin Subscriptions')
@Controller('super-admin/subscriptions')
@SystemRoles(SystemRole.SUPER_ADMIN)
@ApiExtraModels(
  SubscriptionResponseDto,
  SubscriptionResponseDtoNullable,
  CreateSubscriptionRequestDto,
  ChangeSubscriptionRequestDto,
  ActiveSubscriptionResponseDto,
  UpdateBillingInfoDto,
  UpdateStartDateDto,
  UpdateMonthlyCreditsDto,
  OrgSubscriptionHistoryItemDto,
  OrgSubscriptionsResponseDto,
)
export class SuperAdminSubscriptionsController {
  private readonly logger = new Logger(SuperAdminSubscriptionsController.name);

  constructor(
    private readonly getLatestSubscriptionUseCase: GetLatestSubscriptionUseCase,
    private readonly listOrgSubscriptionsUseCase: ListOrgSubscriptionsUseCase,
    private readonly createSubscriptionUseCase: CreateSubscriptionUseCase,
    private readonly changeSubscriptionUseCase: ChangeSubscriptionUseCase,
    private readonly cancelSubscriptionUseCase: CancelSubscriptionUseCase,
    private readonly uncancelSubscriptionUseCase: UncancelSubscriptionUseCase,
    private readonly subscriptionResponseMapper: SubscriptionResponseMapper,
    private readonly updateSeatsUseCase: UpdateSeatsWithAllocationLockUseCase,
    private readonly updateBillingInfoUseCase: UpdateBillingInfoUseCase,
    private readonly updateStartDateUseCase: UpdateStartDateUseCase,
    private readonly updateMonthlyCreditsUseCase: UpdateMonthlyCreditsUseCase,
  ) {}

  @Get(':orgId/history')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "List an organization's subscription history",
    description:
      'Return every subscription belonging to the organization, newest first, with lifecycle status. Super admins only. Does not change or constrain existing subscriptions.',
  })
  @OrgIdParam('Organization ID to list subscriptions for')
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully retrieved subscription history',
    type: OrgSubscriptionsResponseDto,
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async getSubscriptionHistory(
    @Param('orgId') orgId: UUID,
  ): Promise<OrgSubscriptionsResponseDto> {
    this.logger.log({ orgId }, 'Listing subscription history as super admin');
    const result = await this.listOrgSubscriptionsUseCase.execute(
      new ListOrgSubscriptionsQuery(orgId),
    );
    return this.subscriptionResponseMapper.toHistoryResponse(result);
  }

  @Get(':orgId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get subscription details for a specific organization',
    description:
      'Retrieve subscription details for the specified organization. This endpoint is only accessible to super admins.',
  })
  @OrgIdParam('Organization ID to get subscription for')
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully retrieved subscription details',
    schema: {
      $ref: getSchemaPath(SubscriptionResponseDtoNullable),
    },
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async getSubscription(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
  ): Promise<SubscriptionResponseDtoNullable> {
    this.logger.log({ orgId, userId }, 'Getting subscription as super admin');

    try {
      const query = new GetLatestSubscriptionQuery({
        orgId,
        requestingUserId: userId,
      });

      const result = await this.getLatestSubscriptionUseCase.execute(query);

      const responseDto = this.subscriptionResponseMapper.toDto(result);
      this.logger.log({ orgId }, 'Successfully retrieved subscription');

      return { subscription: responseDto };
    } catch (error) {
      if (error instanceof SubscriptionNotFoundError) {
        this.logger.warn({ orgId }, 'No subscription found');
        return { subscription: undefined };
      }
      throw error;
    }
  }

  @Post(':orgId')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new subscription for a specific organization',
    description:
      'Create a new subscription for the specified organization. This endpoint is only accessible to super admins.',
  })
  @OrgIdParam('Organization ID to create subscription for')
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Successfully created subscription',
    schema: {
      $ref: getSchemaPath(SubscriptionResponseDto),
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid subscription data provided',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Subscription already exists for this organization',
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async createSubscription(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Body() createSubscriptionDto: CreateSubscriptionRequestDto,
  ): Promise<void> {
    this.logger.log({ orgId, userId }, 'Creating subscription as super admin');
    await this.createSubscriptionUseCase.execute(
      toCreateCommand(orgId, userId, createSubscriptionDto),
    );
    this.logger.log({ orgId }, 'Successfully created subscription');
  }

  @Post(':orgId/change')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Change an organization subscription (cancel/delete + recreate)',
    description:
      'Ends the current subscription (cancelled or deleted, per oldSubscriptionDisposition) and creates a new one with the provided data. This is the only way to change subscription type. Only accessible to super admins.',
  })
  @OrgIdParam('Organization ID to change the subscription for')
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully changed subscription',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid subscription data provided',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No active subscription found for the organization',
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async changeSubscription(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Body() changeSubscriptionDto: ChangeSubscriptionRequestDto,
  ): Promise<void> {
    this.logger.log({ orgId, userId }, 'Changing subscription as super admin');
    await this.changeSubscriptionUseCase.execute(
      toChangeCommand(orgId, userId, changeSubscriptionDto),
    );
    this.logger.log({ orgId }, 'Successfully changed subscription');
  }

  @Put(':orgId/seats')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Update the number of seats for a specific organization',
    description:
      'Update the number of seats for the specified organization. This endpoint is only accessible to super admins.',
  })
  @OrgIdParam('Organization ID to update seats for')
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated seats',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid seat update data provided',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No subscription found for the organization',
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async updateSeats(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Body() updateSeatsDto: UpdateSeatsDto,
  ): Promise<void> {
    this.logger.log(
      { orgId, userId },
      'Updating subscription seats as super admin',
    );
    const command = new UpdateSeatsCommand({
      orgId,
      requestingUserId: userId,
      noOfSeats: updateSeatsDto.noOfSeats,
    });
    await this.updateSeatsUseCase.execute(command);
    this.logger.log({ orgId }, 'Successfully updated subscription seats');
  }

  @Put(':orgId/monthly-credits')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Update monthly credits for an organization (super admin)',
  })
  @OrgIdParam('Organization ID to update monthly credits for')
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated monthly credits',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Invalid monthly credits provided or subscription is not usage-based',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No subscription found for the organization',
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  async updateMonthlyCredits(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Body() updateMonthlyCreditsDto: UpdateMonthlyCreditsDto,
  ): Promise<void> {
    this.logger.log(
      { orgId, userId },
      'Updating monthly credits as super admin',
    );
    const command = new UpdateMonthlyCreditsCommand({
      orgId,
      requestingUserId: userId,
      monthlyCredits: updateMonthlyCreditsDto.monthlyCredits,
    });
    await this.updateMonthlyCreditsUseCase.execute(command);
    this.logger.log({ orgId }, 'Successfully updated monthly credits');
  }

  @Put(':orgId/billing-info')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Update the billing information for a specific organization',
    description:
      'Update the billing information for the specified organization. This endpoint is only accessible to super admins.',
  })
  @OrgIdParam('Organization ID to update billing info for')
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated billing information',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid billing information provided',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No subscription found for the organization',
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async updateBillingInfo(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Body() updateBillingInfoDto: UpdateBillingInfoDto,
  ): Promise<void> {
    this.logger.log(
      { orgId, userId },
      'Updating subscription billing info as super admin',
    );
    const command = new UpdateBillingInfoCommand({
      orgId,
      requestingUserId: userId,
      billingInfo: toBillingInfoParams(updateBillingInfoDto),
    });
    await this.updateBillingInfoUseCase.execute(command);
    this.logger.log(
      { orgId },
      'Successfully updated subscription billing info',
    );
  }

  @Put(':orgId/start-date')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Update the start date for a specific organization subscription',
    description:
      'Update the start date for the latest subscription of the specified organization. This endpoint is only accessible to super admins.',
  })
  @OrgIdParam('Organization ID to update the subscription start date for')
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated subscription start date',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid start date provided',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No subscription found for the organization',
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async updateStartDate(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Body() updateStartDateDto: UpdateStartDateDto,
  ): Promise<void> {
    this.logger.log(
      { orgId, userId },
      'Updating subscription start date as super admin',
    );

    const command = new UpdateStartDateCommand({
      orgId,
      requestingUserId: userId,
      startsAt: new Date(updateStartDateDto.startsAt),
    });

    await this.updateStartDateUseCase.execute(command);
    this.logger.log({ orgId }, 'Successfully updated subscription start date');
  }

  @Delete(':orgId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Cancel the subscription for a specific organization',
    description:
      'Cancel the subscription for the specified organization. This endpoint is only accessible to super admins.',
  })
  @OrgIdParam('Organization ID to cancel subscription for')
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully cancelled subscription',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No subscription found for the organization',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Subscription is already cancelled',
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async cancelSubscription(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
  ): Promise<void> {
    this.logger.log(
      { orgId, userId },
      'Cancelling subscription as super admin',
    );

    const command = new CancelSubscriptionCommand({
      orgId,
      requestingUserId: userId,
    });
    await this.cancelSubscriptionUseCase.execute(command);
    this.logger.log({ orgId }, 'Successfully cancelled subscription');
  }

  @Post(':orgId/uncancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Uncancel the subscription for a specific organization',
    description:
      'Uncancel the subscription for the specified organization. This endpoint is only accessible to super admins.',
  })
  @OrgIdParam('Organization ID to uncancel subscription for')
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully uncancelled subscription',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No subscription found for the organization',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Subscription is not cancelled',
  })
  @ApiUnauthorizedResponse({ description: UNAUTHORIZED_DESCRIPTION })
  @ApiInternalServerErrorResponse({ description: INTERNAL_ERROR_DESCRIPTION })
  async uncancelSubscription(
    @Param('orgId') orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
  ): Promise<void> {
    this.logger.log(
      { orgId, userId },
      'Uncancelling subscription as super admin',
    );

    const command = new UncancelSubscriptionCommand({
      orgId,
      requestingUserId: userId,
    });

    await this.uncancelSubscriptionUseCase.execute(command);
    this.logger.log({ orgId }, 'Successfully uncancelled subscription');
  }
}
