import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { FeatureFlag } from 'src/config/features.config';
import { ClearRecordingTemplateDefaultCommand } from 'src/domain/recording-templates/application/use-cases/clear-recording-template-default/clear-recording-template-default.command';
import { ClearRecordingTemplateDefaultUseCase } from 'src/domain/recording-templates/application/use-cases/clear-recording-template-default/clear-recording-template-default.use-case';
import { GetEffectiveRecordingTemplateQuery } from 'src/domain/recording-templates/application/use-cases/get-effective-recording-template/get-effective-recording-template.query';
import { GetEffectiveRecordingTemplateUseCase } from 'src/domain/recording-templates/application/use-cases/get-effective-recording-template/get-effective-recording-template.use-case';
import { ListRecordingTemplateDefaultsQuery } from 'src/domain/recording-templates/application/use-cases/list-recording-template-defaults/list-recording-template-defaults.query';
import { ListRecordingTemplateDefaultsUseCase } from 'src/domain/recording-templates/application/use-cases/list-recording-template-defaults/list-recording-template-defaults.use-case';
import { SetRecordingTemplateDefaultCommand } from 'src/domain/recording-templates/application/use-cases/set-recording-template-default/set-recording-template-default.command';
import { SetRecordingTemplateDefaultUseCase } from 'src/domain/recording-templates/application/use-cases/set-recording-template-default/set-recording-template-default.use-case';
import { RecordingTemplateDefaultOwnerDto } from 'src/domain/recording-templates/presenters/http/dtos/recording-template-default-owner.dto';
import { RecordingTemplateDefaultListResponseDto } from 'src/domain/recording-templates/presenters/http/dtos/recording-template-default-response.dto';
import { RecordingTemplateDefaultScopeDto } from 'src/domain/recording-templates/presenters/http/dtos/recording-template-default-scope.dto';
import {
  toRecordingTemplateListScope,
  toRecordingTemplateOwner,
} from 'src/domain/recording-templates/presenters/http/dtos/recording-template-owner.dto';
import { RecordingTemplateResponseDto } from 'src/domain/recording-templates/presenters/http/dtos/recording-template-response.dto';
import { SetRecordingTemplateDefaultDto } from 'src/domain/recording-templates/presenters/http/dtos/set-recording-template-default.dto';
import { RequirePermission } from 'src/iam/authorization/application/decorators/permissions.decorator';
import { RequireFeature } from 'src/iam/feature-flags/application/guards/feature.guard';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { RecordingTemplateDefaultDtoMapper } from './mappers/recording-template-default-dto.mapper';
import { RecordingTemplateDtoMapper } from './mappers/recording-template-dto.mapper';

@ApiTags('recording-templates')
@RequireFeature(FeatureFlag.Recordings)
@Controller('recording-template-defaults')
export class RecordingTemplateDefaultsController {
  private readonly logger = new Logger(
    RecordingTemplateDefaultsController.name,
  );

  constructor(
    private readonly listDefaults: ListRecordingTemplateDefaultsUseCase,
    private readonly getEffective: GetEffectiveRecordingTemplateUseCase,
    private readonly setDefault: SetRecordingTemplateDefaultUseCase,
    private readonly clearDefault: ClearRecordingTemplateDefaultUseCase,
    private readonly defaultMapper: RecordingTemplateDefaultDtoMapper,
    private readonly templateMapper: RecordingTemplateDtoMapper,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'List the stored defaults of the user, their teams and organization, or of a workspace and the organization',
  })
  @ApiResponse({ status: 200, type: RecordingTemplateDefaultListResponseDto })
  async findAll(
    @Query() query: RecordingTemplateDefaultScopeDto,
  ): Promise<RecordingTemplateDefaultListResponseDto> {
    const defaults = await this.listDefaults.execute(
      new ListRecordingTemplateDefaultsQuery(
        toRecordingTemplateListScope(query),
      ),
    );
    return { data: defaults.map((entry) => this.defaultMapper.toDto(entry)) };
  }

  @Get('effective')
  @ApiOperation({
    summary:
      'The template a new meeting of the owner starts with: the owner’s default, else the organization’s, else the built-in template',
  })
  @ApiResponse({ status: 200, type: RecordingTemplateResponseDto })
  @ApiResponse({ status: 404, description: 'Owner not found' })
  async findEffective(
    @Query() query: RecordingTemplateDefaultOwnerDto,
  ): Promise<RecordingTemplateResponseDto> {
    const template = await this.getEffective.execute(
      new GetEffectiveRecordingTemplateQuery(toRecordingTemplateOwner(query)),
    );
    return this.templateMapper.toDto(template);
  }

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Set an owner’s default template' })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 400,
    description: 'The template cannot be this owner’s default',
  })
  @ApiResponse({ status: 403, description: 'The owner is not manageable' })
  @ApiResponse({ status: 404, description: 'Owner or template not found' })
  async set(@Body() dto: SetRecordingTemplateDefaultDto): Promise<void> {
    this.logger.log(
      { ownerType: dto.ownerType, templateId: dto.templateId },
      'set',
    );
    await this.setDefault.execute(
      new SetRecordingTemplateDefaultCommand(
        toRecordingTemplateOwner(dto),
        dto.templateId,
      ),
    );
  }

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Clear an owner’s default; the organization’s default, else the built-in template, applies again',
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 403, description: 'The owner is not manageable' })
  @ApiResponse({ status: 404, description: 'Owner not found' })
  async clear(@Query() query: RecordingTemplateDefaultOwnerDto): Promise<void> {
    this.logger.log({ ownerType: query.ownerType }, 'clear');
    await this.clearDefault.execute(
      new ClearRecordingTemplateDefaultCommand(toRecordingTemplateOwner(query)),
    );
  }
}
