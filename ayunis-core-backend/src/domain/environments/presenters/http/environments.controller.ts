import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import { RateLimit } from 'src/common/decorators/rate-limit.decorator';
import { FeatureFlag } from 'src/config/features.config';
import { CreateEnvironmentCommand } from 'src/domain/environments/application/use-cases/create-environment/create-environment.command';
import { CreateEnvironmentUseCase } from 'src/domain/environments/application/use-cases/create-environment/create-environment.use-case';
import { DeleteEnvironmentCommand } from 'src/domain/environments/application/use-cases/delete-environment/delete-environment.command';
import { DeleteEnvironmentUseCase } from 'src/domain/environments/application/use-cases/delete-environment/delete-environment.use-case';
import { DisconnectEnvironmentCommand } from 'src/domain/environments/application/use-cases/disconnect-environment/disconnect-environment.command';
import { DisconnectEnvironmentUseCase } from 'src/domain/environments/application/use-cases/disconnect-environment/disconnect-environment.use-case';
import { GetEnvironmentQuery } from 'src/domain/environments/application/use-cases/get-environment/get-environment.query';
import { GetEnvironmentUseCase } from 'src/domain/environments/application/use-cases/get-environment/get-environment.use-case';
import { IssueEnvironmentSetupTokenCommand } from 'src/domain/environments/application/use-cases/issue-environment-setup-token/issue-environment-setup-token.command';
import { IssueEnvironmentSetupTokenUseCase } from 'src/domain/environments/application/use-cases/issue-environment-setup-token/issue-environment-setup-token.use-case';
import { ListEnvironmentsUseCase } from 'src/domain/environments/application/use-cases/list-environments/list-environments.use-case';
import { UpdateEnvironmentCommand } from 'src/domain/environments/application/use-cases/update-environment/update-environment.command';
import { UpdateEnvironmentUseCase } from 'src/domain/environments/application/use-cases/update-environment/update-environment.use-case';
import { EnvironmentAssignments } from 'src/domain/environments/domain/environment-assignments';
import { EnvironmentConfirmations } from 'src/domain/environments/domain/environment-confirmations';
import { Roles } from 'src/iam/authorization/application/decorators/roles.decorator';
import { RequireFeature } from 'src/iam/feature-flags/application/guards/feature.guard';
import { CreateEnvironmentDto } from './dtos/create-environment.dto';
import {
  EnvironmentResponseDto,
  EnvironmentWithSetupTokenResponseDto,
} from './dtos/environment-response.dto';
import { UpdateEnvironmentDto } from './dtos/update-environment.dto';
import {
  toEnvironmentResponseDto,
  toEnvironmentWithSetupTokenResponseDto,
} from './mappers/environment-dto.mapper';

@ApiTags('environments')
@Controller('environments')
@Roles(UserRole.ADMIN)
@RequireFeature(FeatureFlag.RemoteEnvironments)
@ApiForbiddenResponse({ description: 'Not an admin of the organization' })
@ApiNotFoundResponse({
  description: 'Remote environments are disabled, or no such environment',
})
export class EnvironmentsController {
  constructor(
    private readonly listEnvironmentsUseCase: ListEnvironmentsUseCase,
    private readonly createEnvironmentUseCase: CreateEnvironmentUseCase,
    private readonly getEnvironmentUseCase: GetEnvironmentUseCase,
    private readonly updateEnvironmentUseCase: UpdateEnvironmentUseCase,
    private readonly issueEnvironmentSetupTokenUseCase: IssueEnvironmentSetupTokenUseCase,
    private readonly deleteEnvironmentUseCase: DeleteEnvironmentUseCase,
    private readonly disconnectEnvironmentUseCase: DisconnectEnvironmentUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: "List the organization's remote environments" })
  @ApiOkResponse({ type: [EnvironmentResponseDto] })
  async list(): Promise<EnvironmentResponseDto[]> {
    const environments = await this.listEnvironmentsUseCase.execute();
    return environments.map((status) => toEnvironmentResponseDto(status));
  }

  @Post()
  @RateLimit({ limit: 30, windowMs: 15 * 60 * 1000 })
  @ApiOperation({
    summary:
      'Create a remote environment. The setup token is returned only in this response.',
  })
  @ApiCreatedResponse({ type: EnvironmentWithSetupTokenResponseDto })
  @ApiConflictResponse({ description: 'The name is already taken' })
  async create(
    @Body() dto: CreateEnvironmentDto,
  ): Promise<EnvironmentWithSetupTokenResponseDto> {
    const result = await this.createEnvironmentUseCase.execute(
      new CreateEnvironmentCommand(
        dto.name,
        dto.description ?? null,
        dto.instructions ?? null,
      ),
    );
    return toEnvironmentWithSetupTokenResponseDto(result);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a remote environment' })
  @ApiOkResponse({ type: EnvironmentResponseDto })
  async get(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<EnvironmentResponseDto> {
    const environment = await this.getEnvironmentUseCase.execute(
      new GetEnvironmentQuery(id),
    );
    return toEnvironmentResponseDto(environment);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Change the name, description, instructions, assignments or confirmations of a remote environment',
  })
  @ApiOkResponse({ type: EnvironmentResponseDto })
  @ApiConflictResponse({ description: 'The name is already taken' })
  async update(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() dto: UpdateEnvironmentDto,
  ): Promise<EnvironmentResponseDto> {
    const environment = await this.updateEnvironmentUseCase.execute(
      new UpdateEnvironmentCommand(id, {
        name: dto.name,
        description: dto.description,
        instructions: dto.instructions,
        assignments: dto.assignments
          ? new EnvironmentAssignments(dto.assignments)
          : undefined,
        confirmations: dto.confirmations
          ? new EnvironmentConfirmations(dto.confirmations)
          : undefined,
      }),
    );
    return toEnvironmentResponseDto(environment);
  }

  @Post(':id/setup-token')
  @RateLimit({ limit: 30, windowMs: 15 * 60 * 1000 })
  @ApiOperation({
    summary:
      'Issue a new setup token, replacing the previous one. Returned only in this response.',
  })
  @ApiCreatedResponse({ type: EnvironmentWithSetupTokenResponseDto })
  async issueSetupToken(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<EnvironmentWithSetupTokenResponseDto> {
    const result = await this.issueEnvironmentSetupTokenUseCase.execute(
      new IssueEnvironmentSetupTokenCommand(id),
    );
    return toEnvironmentWithSetupTokenResponseDto(result);
  }

  @Post(':id/disconnect')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      "Disconnect a remote environment: revokes its runner's credential and ends its session",
  })
  @ApiOkResponse({ type: EnvironmentResponseDto })
  async disconnect(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<EnvironmentResponseDto> {
    const environment = await this.disconnectEnvironmentUseCase.execute(
      new DisconnectEnvironmentCommand(id),
    );
    return toEnvironmentResponseDto(environment);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a remote environment' })
  @ApiNoContentResponse({ description: 'Deleted' })
  async delete(@Param('id', ParseUUIDPipe) id: UUID): Promise<void> {
    await this.deleteEnvironmentUseCase.execute(
      new DeleteEnvironmentCommand(id),
    );
  }
}
