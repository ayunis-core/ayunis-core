import {
  Controller,
  Get,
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
  ApiUnauthorizedResponse,
  ApiInternalServerErrorResponse,
} from '@nestjs/swagger';
import { RequireServerFeature } from 'src/iam/feature-flags/application/guards/server-feature.guard';
import { ServerAllowsFeatureUseCase } from 'src/iam/feature-flags/application/use-cases/server-allows-feature/server-allows-feature.use-case';
import { FeatureFlag } from 'src/config/features.config';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { SystemRole } from 'src/common/context/system-role.enum';
import { GetCreditsPerEuroUseCase } from 'src/iam/platform-config/application/use-cases/get-credits-per-euro/get-credits-per-euro.use-case';
import { SetCreditsPerEuroUseCase } from 'src/iam/platform-config/application/use-cases/set-credits-per-euro/set-credits-per-euro.use-case';
import { SetCreditsPerEuroCommand } from 'src/iam/platform-config/application/use-cases/set-credits-per-euro/set-credits-per-euro.command';
import { GetFairUseLimitsUseCase } from 'src/iam/platform-config/application/use-cases/get-fair-use-limits/get-fair-use-limits.use-case';
import { SetFairUseLimitUseCase } from 'src/iam/platform-config/application/use-cases/set-fair-use-limit/set-fair-use-limit.use-case';
import { SetFairUseLimitCommand } from 'src/iam/platform-config/application/use-cases/set-fair-use-limit/set-fair-use-limit.command';
import { SetImageFairUseLimitUseCase } from 'src/iam/platform-config/application/use-cases/set-image-fair-use-limit/set-image-fair-use-limit.use-case';
import { SetImageFairUseLimitCommand } from 'src/iam/platform-config/application/use-cases/set-image-fair-use-limit/set-image-fair-use-limit.command';
import { SetRecordingFairUseLimitUseCase } from 'src/iam/platform-config/application/use-cases/set-recording-fair-use-limit/set-recording-fair-use-limit.use-case';
import { SetRecordingFairUseLimitCommand } from 'src/iam/platform-config/application/use-cases/set-recording-fair-use-limit/set-recording-fair-use-limit.command';
import { SetAppAlertUseCase } from 'src/iam/platform-config/application/use-cases/set-app-alert/set-app-alert.use-case';
import { SetAppAlertCommand } from 'src/iam/platform-config/application/use-cases/set-app-alert/set-app-alert.command';
import { GetAcademyMinimumModuleSecondsUseCase } from 'src/iam/platform-config/application/use-cases/get-academy-minimum-module-seconds/get-academy-minimum-module-seconds.use-case';
import { SetAcademyMinimumModuleSecondsUseCase } from 'src/iam/platform-config/application/use-cases/set-academy-minimum-module-seconds/set-academy-minimum-module-seconds.use-case';
import { SetAcademyMinimumModuleSecondsCommand } from 'src/iam/platform-config/application/use-cases/set-academy-minimum-module-seconds/set-academy-minimum-module-seconds.command';
import { GetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/get-consumption-prices/get-consumption-prices.use-case';
import { SetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/set-consumption-prices/set-consumption-prices.use-case';
import { SetConsumptionPricesCommand } from 'src/iam/platform-config/application/use-cases/set-consumption-prices/set-consumption-prices.command';
import { GetFairUseWindowsUseCase } from 'src/iam/platform-config/application/use-cases/get-fair-use-windows/get-fair-use-windows.use-case';
import { SetFairUseWindowsUseCase } from 'src/iam/platform-config/application/use-cases/set-fair-use-windows/set-fair-use-windows.use-case';
import { SetFairUseWindowsCommand } from 'src/iam/platform-config/application/use-cases/set-fair-use-windows/set-fair-use-windows.command';
import { FairUseWindowsDto } from 'src/iam/platform-config/presenters/http/dtos/fair-use-windows.dto';
import { AcademyMinimumModuleSecondsDto } from 'src/iam/platform-config/presenters/http/dtos/academy-minimum-module-seconds.dto';
import { ConsumptionPricesDto } from 'src/iam/platform-config/presenters/http/dtos/consumption-prices.dto';
import { CreditsPerEuroResponseDto } from 'src/iam/platform-config/presenters/http/dtos/credits-per-euro-response.dto';
import { SetCreditsPerEuroRequestDto } from 'src/iam/platform-config/presenters/http/dtos/set-credits-per-euro-request.dto';
import { FairUseLimitsResponseDto } from 'src/iam/platform-config/presenters/http/dtos/fair-use-limits-response.dto';
import { SetFairUseLimitRequestDto } from 'src/iam/platform-config/presenters/http/dtos/set-fair-use-limit-request.dto';
import { SetImageFairUseLimitRequestDto } from 'src/iam/platform-config/presenters/http/dtos/set-image-fair-use-limit-request.dto';
import { SetRecordingFairUseLimitRequestDto } from 'src/iam/platform-config/presenters/http/dtos/set-recording-fair-use-limit-request.dto';
import { SetAppAlertRequestDto } from 'src/iam/platform-config/presenters/http/dtos/set-app-alert-request.dto';

@ApiTags('Super Admin Platform Config')
@Controller('super-admin/platform-config')
@SystemRoles(SystemRole.SUPER_ADMIN)
export class SuperAdminPlatformConfigController {
  private readonly logger = new Logger(SuperAdminPlatformConfigController.name);

  constructor(
    private readonly getCreditsPerEuroUseCase: GetCreditsPerEuroUseCase,
    private readonly setCreditsPerEuroUseCase: SetCreditsPerEuroUseCase,
    private readonly getFairUseLimitsUseCase: GetFairUseLimitsUseCase,
    private readonly setFairUseLimitUseCase: SetFairUseLimitUseCase,
    private readonly setImageFairUseLimitUseCase: SetImageFairUseLimitUseCase,
    private readonly setRecordingFairUseLimitUseCase: SetRecordingFairUseLimitUseCase,
    private readonly setAppAlertUseCase: SetAppAlertUseCase,
    private readonly getAcademyMinimumModuleSecondsUseCase: GetAcademyMinimumModuleSecondsUseCase,
    private readonly setAcademyMinimumModuleSecondsUseCase: SetAcademyMinimumModuleSecondsUseCase,
    private readonly getConsumptionPricesUseCase: GetConsumptionPricesUseCase,
    private readonly setConsumptionPricesUseCase: SetConsumptionPricesUseCase,
    private readonly getFairUseWindowsUseCase: GetFairUseWindowsUseCase,
    private readonly setFairUseWindowsUseCase: SetFairUseWindowsUseCase,
    private readonly serverAllowsFeatureUseCase: ServerAllowsFeatureUseCase,
  ) {}

  @Get('fair-use-windows')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get the fair-use cost windows',
    description:
      'Length and EUR amount of the short and the long sliding window that limit what the usage of a user in a seat-based or trial organization may cost. An unset or invalid value reads as its default. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully retrieved the fair-use windows',
    type: FairUseWindowsDto,
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async getFairUseWindows(): Promise<FairUseWindowsDto> {
    return this.getFairUseWindowsUseCase.execute();
  }

  @Put('fair-use-windows')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the fair-use cost windows',
    description:
      'Replaces both windows. Takes effect on the next request. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated the fair-use windows',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Invalid value provided (length must be a whole number of milliseconds above 0, amount a number above 0)',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async setFairUseWindows(@Body() dto: FairUseWindowsDto): Promise<void> {
    await this.setFairUseWindowsUseCase.execute(
      new SetFairUseWindowsCommand({
        windows: {
          short: {
            lengthMs: dto.short.lengthMs,
            amountEur: dto.short.amountEur,
          },
          long: { lengthMs: dto.long.lengthMs, amountEur: dto.long.amountEur },
        },
      }),
    );
  }

  @Get('consumption-prices')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get the prices of transcription and OCR',
    description:
      'EUR prices of consumption outside the model catalog. A null price means the consumption is not charged. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully retrieved the consumption prices',
    type: ConsumptionPricesDto,
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async getConsumptionPrices(): Promise<ConsumptionPricesDto> {
    return this.getConsumptionPricesUseCase.execute();
  }

  @Put('consumption-prices')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the prices of transcription and OCR',
    description:
      'Replaces both prices. null clears a price, so that consumption is no longer charged; 0 makes it free. Takes effect immediately. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated the consumption prices',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Invalid value provided (each price must be null or a non-negative number)',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async setConsumptionPrices(@Body() dto: ConsumptionPricesDto): Promise<void> {
    await this.setConsumptionPricesUseCase.execute(
      new SetConsumptionPricesCommand({
        prices: {
          transcriptionEurPerMinute: dto.transcriptionEurPerMinute,
          ocrEurPerPage: dto.ocrEurPerPage,
        },
      }),
    );
  }

  @Get('credits-per-euro')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get the current credits-per-euro configuration',
    description:
      'Retrieve the global credits-per-euro value used for credit calculations. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully retrieved credits-per-euro value',
    type: CreditsPerEuroResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Credits-per-euro value has not been configured',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async getCreditsPerEuro(): Promise<CreditsPerEuroResponseDto> {
    this.logger.log('Getting credits-per-euro configuration');
    const creditsPerEuro = await this.getCreditsPerEuroUseCase.execute();
    return { creditsPerEuro };
  }

  @Put('credits-per-euro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the credits-per-euro configuration',
    description:
      'Update the global credits-per-euro value used for credit calculations. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated credits-per-euro value',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid value provided (must be positive number)',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async setCreditsPerEuro(
    @Body() dto: SetCreditsPerEuroRequestDto,
  ): Promise<void> {
    this.logger.log(
      { creditsPerEuro: dto.creditsPerEuro },
      'Setting credits-per-euro',
    );
    const command = new SetCreditsPerEuroCommand({
      creditsPerEuro: dto.creditsPerEuro,
    });
    await this.setCreditsPerEuroUseCase.execute(command);
    this.logger.log('Successfully updated credits-per-euro configuration');
  }

  @Get('fair-use-limits')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get the current fair-use limits',
    description:
      'Retrieve the configured fair-use limits: per-tier message limits (zero, low, medium, high), a single global image-generation limit and the per-user recording upload limit. Missing keys fall back to baked-in defaults so this endpoint always returns 200. The zero-tier value is informational only — runtime quota enforcement skips ZERO-tier models entirely. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully retrieved fair-use limits',
    type: FairUseLimitsResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async getFairUseLimits(): Promise<FairUseLimitsResponseDto> {
    this.logger.log('Getting fair-use limits configuration');
    const limits = await this.getFairUseLimitsUseCase.execute();
    return {
      ...limits,
      recordingsAvailable: this.serverAllowsFeatureUseCase.execute(
        FeatureFlag.Recordings,
      ),
    };
  }

  @Put('fair-use-limits')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the fair-use limit for a single model tier',
    description:
      'Update the messages-per-window limit for one model tier (zero, low, medium, or high). Storing a value for the zero tier is permitted but informational — runtime quota enforcement skips ZERO-tier models. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated fair-use limit for the given tier',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid value provided (limit and windowMs must be positive)',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async setFairUseLimit(@Body() dto: SetFairUseLimitRequestDto): Promise<void> {
    this.logger.log(
      { tier: dto.tier, limit: dto.limit, windowMs: dto.windowMs },
      'Setting fair-use limit',
    );
    const command = new SetFairUseLimitCommand({
      tier: dto.tier,
      limit: dto.limit,
      windowMs: dto.windowMs,
    });
    await this.setFairUseLimitUseCase.execute(command);
    this.logger.log('Successfully updated fair-use limit');
  }

  @Put('image-fair-use-limit')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the fair-use limit for image generation',
    description:
      'Update the images-per-window fair-use limit. Image generation has a single global bucket (no tiering), so this endpoint takes only limit + windowMs. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated image fair-use limit',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid value provided (limit and windowMs must be positive)',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async setImageFairUseLimit(
    @Body() dto: SetImageFairUseLimitRequestDto,
  ): Promise<void> {
    this.logger.log(
      { limit: dto.limit, windowMs: dto.windowMs },
      'Setting image fair-use limit',
    );
    const command = new SetImageFairUseLimitCommand({
      limit: dto.limit,
      windowMs: dto.windowMs,
    });
    await this.setImageFairUseLimitUseCase.execute(command);
    this.logger.log('Successfully updated image fair-use limit');
  }

  @Put('recording-fair-use-limit')
  @RequireServerFeature(FeatureFlag.Recordings)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the fair-use limit for recording uploads',
    description:
      "Update how many recording uploads each user may start per window. Takes effect on the next upload. Not available while server config switches recordings off; the super admin's own organization doesn't matter. Super admin only.",
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated the recording fair-use limit',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid value provided (limit and windowMs must be positive)',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Server config switches recordings off',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async setRecordingFairUseLimit(
    @Body() dto: SetRecordingFairUseLimitRequestDto,
  ): Promise<void> {
    await this.setRecordingFairUseLimitUseCase.execute(
      new SetRecordingFairUseLimitCommand({
        limit: dto.limit,
        windowMs: dto.windowMs,
      }),
    );
  }

  @Put('app-alert')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the app-wide alert banner',
    description:
      'Enable or disable the persistent alert banner shown to all users and set its message. When enabling, a non-empty message is required. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated the app alert banner',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Invalid value provided (message required when enabled, or message too long)',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async setAppAlert(@Body() dto: SetAppAlertRequestDto): Promise<void> {
    this.logger.log({ enabled: dto.enabled }, 'Setting app alert');
    const command = new SetAppAlertCommand({
      enabled: dto.enabled,
      message: dto.message,
    });
    await this.setAppAlertUseCase.execute(command);
    this.logger.log('Successfully updated app alert banner');
  }

  @Get('academy-minimum-module-seconds')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get the academy minimum time per video page',
    description:
      'Seconds each academy video page must be open and visible before its chapter can be confirmed. Defaults to 60 when unset. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully retrieved the academy minimum time',
    type: AcademyMinimumModuleSecondsDto,
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async getAcademyMinimumModuleSeconds(): Promise<AcademyMinimumModuleSecondsDto> {
    this.logger.log('Getting academy minimum module seconds');
    const seconds = await this.getAcademyMinimumModuleSecondsUseCase.execute();
    return { seconds };
  }

  @Put('academy-minimum-module-seconds')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set the academy minimum time per video page',
    description:
      'Update the seconds each academy video page must be open and visible before its chapter can be confirmed. 0 disables the requirement. Super admin only.',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully updated the academy minimum time',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid value provided (must be a non-negative integer)',
  })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async setAcademyMinimumModuleSeconds(
    @Body() dto: AcademyMinimumModuleSecondsDto,
  ): Promise<void> {
    this.logger.log(
      { seconds: dto.seconds },
      'Setting academy minimum module seconds',
    );
    await this.setAcademyMinimumModuleSecondsUseCase.execute(
      new SetAcademyMinimumModuleSecondsCommand({ seconds: dto.seconds }),
    );
  }
}
