import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/features.config';
import { CreateRecordingTemplateCommand } from 'src/domain/recording-templates/application/use-cases/create-recording-template/create-recording-template.command';
import { CreateRecordingTemplateUseCase } from 'src/domain/recording-templates/application/use-cases/create-recording-template/create-recording-template.use-case';
import { DeleteRecordingTemplateCommand } from 'src/domain/recording-templates/application/use-cases/delete-recording-template/delete-recording-template.command';
import { DeleteRecordingTemplateUseCase } from 'src/domain/recording-templates/application/use-cases/delete-recording-template/delete-recording-template.use-case';
import { FindRecordingTemplateQuery } from 'src/domain/recording-templates/application/use-cases/find-recording-template/find-recording-template.query';
import { FindRecordingTemplateUseCase } from 'src/domain/recording-templates/application/use-cases/find-recording-template/find-recording-template.use-case';
import { ListRecordingTemplatesQuery } from 'src/domain/recording-templates/application/use-cases/list-recording-templates/list-recording-templates.query';
import { ListRecordingTemplatesUseCase } from 'src/domain/recording-templates/application/use-cases/list-recording-templates/list-recording-templates.use-case';
import { UpdateRecordingTemplateCommand } from 'src/domain/recording-templates/application/use-cases/update-recording-template/update-recording-template.command';
import { UpdateRecordingTemplateUseCase } from 'src/domain/recording-templates/application/use-cases/update-recording-template/update-recording-template.use-case';
import { CreateRecordingTemplateDto } from 'src/domain/recording-templates/presenters/http/dtos/create-recording-template.dto';
import {
  RecordingTemplateListScopeDto,
  toRecordingTemplateListScope,
  toRecordingTemplateOwner,
} from 'src/domain/recording-templates/presenters/http/dtos/recording-template-owner.dto';
import {
  RecordingTemplateListResponseDto,
  RecordingTemplateResponseDto,
} from 'src/domain/recording-templates/presenters/http/dtos/recording-template-response.dto';
import { UpdateRecordingTemplateDto } from 'src/domain/recording-templates/presenters/http/dtos/update-recording-template.dto';
import { RequirePermission } from 'src/iam/authorization/application/decorators/permissions.decorator';
import { RequireFeature } from 'src/iam/feature-flags/application/guards/feature.guard';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { RecordingTemplateDtoMapper } from './mappers/recording-template-dto.mapper';

@ApiTags('recording-templates')
@RequireFeature(FeatureFlag.Recordings)
@Controller('recording-templates')
export class RecordingTemplatesController {
  private readonly logger = new Logger(RecordingTemplatesController.name);

  constructor(
    private readonly createTemplate: CreateRecordingTemplateUseCase,
    private readonly listTemplates: ListRecordingTemplatesUseCase,
    private readonly findTemplate: FindRecordingTemplateUseCase,
    private readonly updateTemplate: UpdateRecordingTemplateUseCase,
    private readonly deleteTemplate: DeleteRecordingTemplateUseCase,
    private readonly mapper: RecordingTemplateDtoMapper,
  ) {}

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Post()
  @ApiOperation({ summary: 'Create a minutes template' })
  @ApiResponse({ status: 201, type: RecordingTemplateResponseDto })
  @ApiResponse({ status: 403, description: 'The owner is not manageable' })
  async create(
    @Body() dto: CreateRecordingTemplateDto,
  ): Promise<RecordingTemplateResponseDto> {
    this.logger.log({ ownerType: dto.ownerType }, 'create');
    const template = await this.createTemplate.execute(
      new CreateRecordingTemplateCommand(
        toRecordingTemplateOwner(dto),
        dto.name,
        dto.instructions,
      ),
    );
    return this.mapper.toDto(template);
  }

  @Get()
  @ApiOperation({
    summary:
      'List the built-in template and the templates of the user, their teams and organization, or the templates of a workspace',
  })
  @ApiResponse({ status: 200, type: RecordingTemplateListResponseDto })
  async findAll(
    @Query() query: RecordingTemplateListScopeDto,
  ): Promise<RecordingTemplateListResponseDto> {
    const templates = await this.listTemplates.execute(
      new ListRecordingTemplatesQuery(toRecordingTemplateListScope(query)),
    );
    return { data: templates.map((template) => this.mapper.toDto(template)) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a minutes template, or the built-in one' })
  @ApiResponse({ status: 200, type: RecordingTemplateResponseDto })
  @ApiResponse({ status: 404, description: 'Template not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<RecordingTemplateResponseDto> {
    return this.mapper.toDto(
      await this.findTemplate.execute(new FindRecordingTemplateQuery(id)),
    );
  }

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Put(':id')
  @ApiOperation({ summary: 'Change the name and instructions of a template' })
  @ApiResponse({ status: 200, type: RecordingTemplateResponseDto })
  @ApiResponse({
    status: 403,
    description: 'The template is read-only, or the built-in one',
  })
  @ApiResponse({ status: 404, description: 'Template not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() dto: UpdateRecordingTemplateDto,
  ): Promise<RecordingTemplateResponseDto> {
    this.logger.log({ id }, 'update');
    const template = await this.updateTemplate.execute(
      new UpdateRecordingTemplateCommand(id, dto.name, dto.instructions),
    );
    return this.mapper.toDto(template);
  }

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a template; existing minutes stay' })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 403,
    description: 'The template is read-only, or the built-in one',
  })
  @ApiResponse({ status: 404, description: 'Template not found' })
  async delete(@Param('id', ParseUUIDPipe) id: UUID): Promise<void> {
    this.logger.log({ id }, 'delete');
    await this.deleteTemplate.execute(new DeleteRecordingTemplateCommand(id));
  }
}
