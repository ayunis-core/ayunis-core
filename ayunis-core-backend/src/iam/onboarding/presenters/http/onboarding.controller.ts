import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiUnauthorizedResponse,
  ApiInternalServerErrorResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { UUID } from 'crypto';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import { GetOnboardingUseCase } from 'src/iam/onboarding/application/use-cases/get-onboarding/get-onboarding.use-case';
import { GetOnboardingQuery } from 'src/iam/onboarding/application/use-cases/get-onboarding/get-onboarding.query';
import { UpdateOnboardingUseCase } from 'src/iam/onboarding/application/use-cases/update-onboarding/update-onboarding.use-case';
import { UpdateOnboardingCommand } from 'src/iam/onboarding/application/use-cases/update-onboarding/update-onboarding.command';
import { UpdateOnboardingDto } from './dtos/update-onboarding.dto';
import { OnboardingResponseDto } from './dtos/onboarding-response.dto';
import { OnboardingResponseDtoMapper } from './mappers/onboarding-response-dto.mapper';
import { MarkWelcomeVideoSeenUseCase } from 'src/iam/onboarding/application/use-cases/mark-welcome-video-seen/mark-welcome-video-seen.use-case';
import { MarkWelcomeVideoSeenCommand } from 'src/iam/onboarding/application/use-cases/mark-welcome-video-seen/mark-welcome-video-seen.command';
import { GetOnboardingStageUseCase } from 'src/iam/onboarding/application/use-cases/get-onboarding-stage/get-onboarding-stage.use-case';
import { OnboardingStageResponseDto } from './dtos/onboarding-stage-response.dto';
import { CompleteOrgSetupDto } from './dtos/complete-org-setup.dto';
import { CompleteOrgSetupUseCase } from 'src/iam/onboarding/application/use-cases/complete-org-setup/complete-org-setup.use-case';
import { Roles } from 'src/iam/authorization/application/decorators/roles.decorator';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { RequireFeature } from 'src/iam/feature-flags/application/guards/feature.guard';
import { FeatureFlag } from 'src/config/features.config';

@ApiTags('Onboarding')
@Controller('onboarding')
export class OnboardingController {
  private readonly logger = new Logger(OnboardingController.name);

  constructor(
    private readonly getOnboardingUseCase: GetOnboardingUseCase,
    private readonly updateOnboardingUseCase: UpdateOnboardingUseCase,
    private readonly markWelcomeVideoSeenUseCase: MarkWelcomeVideoSeenUseCase,
    private readonly onboardingResponseDtoMapper: OnboardingResponseDtoMapper,
    private readonly getOnboardingStageUseCase: GetOnboardingStageUseCase,
    private readonly completeOrgSetupUseCase: CompleteOrgSetupUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get onboarding progress',
    description:
      "Get the current user's onboarding progress and welcome-video status.",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Onboarding progress',
    type: OnboardingResponseDto,
  })
  @ApiUnauthorizedResponse({ description: 'User not authenticated' })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error occurred while reading onboarding',
  })
  async getOnboarding(
    @CurrentUser(UserProperty.ID) currentUserId: UUID,
  ): Promise<OnboardingResponseDto> {
    this.logger.log('getOnboarding');

    const onboarding = await this.getOnboardingUseCase.execute(
      new GetOnboardingQuery(currentUserId),
    );

    return this.onboardingResponseDtoMapper.toDto(onboarding);
  }

  @Get('stage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get the onboarding stage',
    description:
      "Which onboarding to show the current user, if any, and the model a welcome or profile chat should use. Worked out from the user's memory, chats, personal skills and models on every request; answers with no stage while memory is disabled.",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Onboarding stage',
    type: OnboardingStageResponseDto,
  })
  @ApiUnauthorizedResponse({ description: 'User not authenticated' })
  @ApiInternalServerErrorResponse({
    description:
      'Internal server error occurred while working out the onboarding stage',
  })
  async getOnboardingStage(): Promise<OnboardingStageResponseDto> {
    this.logger.log('getOnboardingStage');
    const { stage, modelId, orgName, orgSetup } =
      await this.getOnboardingStageUseCase.execute();
    return { stage, modelId, orgName, orgSetup };
  }

  @Post('org-setup')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.ADMIN)
  @RequireFeature(FeatureFlag.Memory)
  @ApiOperation({
    summary: "Complete the organization's setup",
    description:
      "Finishes the org setup of an admin's welcome: marks the organization as set up and applies the memory answer to every language model of the organization. Only the first admin to finish completes it.",
  })
  @ApiBody({ type: CompleteOrgSetupDto })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Organization setup completed',
  })
  @ApiBadRequestResponse({ description: 'Invalid payload' })
  @ApiUnauthorizedResponse({ description: 'User not authenticated' })
  @ApiForbiddenResponse({ description: 'User is not an admin' })
  @ApiNotFoundResponse({ description: 'Memory is disabled' })
  @ApiConflictResponse({
    description: "The organization's setup is already completed",
  })
  async completeOrgSetup(@Body() dto: CompleteOrgSetupDto): Promise<void> {
    this.logger.log({ memoryEnabled: dto.memoryEnabled }, 'completeOrgSetup');
    await this.completeOrgSetupUseCase.execute(dto.memoryEnabled);
  }

  @Post('welcome-video-seen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark the welcome video as seen',
    description:
      'Record when the current user first dismisses the welcome video.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Welcome video successfully marked as seen',
    type: OnboardingResponseDto,
  })
  @ApiUnauthorizedResponse({ description: 'User not authenticated' })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error occurred while updating onboarding',
  })
  async markWelcomeVideoSeen(
    @CurrentUser(UserProperty.ID) currentUserId: UUID,
  ): Promise<OnboardingResponseDto> {
    this.logger.log('markWelcomeVideoSeen');

    const onboarding = await this.markWelcomeVideoSeenUseCase.execute(
      new MarkWelcomeVideoSeenCommand(currentUserId),
    );

    return this.onboardingResponseDtoMapper.toDto(onboarding);
  }

  @Put()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update onboarding progress',
    description:
      "Persist the current user's onboarding progress: the IDs of completed steps and whether the checklist is hidden.",
  })
  @ApiBody({
    type: UpdateOnboardingDto,
    description: 'Onboarding progress to persist',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Onboarding progress successfully updated',
    type: OnboardingResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid onboarding payload' })
  @ApiUnauthorizedResponse({ description: 'User not authenticated' })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error occurred while updating onboarding',
  })
  async updateOnboarding(
    @Body() updateOnboardingDto: UpdateOnboardingDto,
    @CurrentUser(UserProperty.ID) currentUserId: UUID,
  ): Promise<OnboardingResponseDto> {
    this.logger.log(
      {
        completedStepIdsCount: updateOnboardingDto.completedStepIds.length,
        hidden: updateOnboardingDto.hidden,
      },
      'updateOnboarding',
    );

    const onboarding = await this.updateOnboardingUseCase.execute(
      new UpdateOnboardingCommand(
        currentUserId,
        updateOnboardingDto.completedStepIds,
        updateOnboardingDto.hidden,
      ),
    );

    return this.onboardingResponseDtoMapper.toDto(onboarding);
  }
}
