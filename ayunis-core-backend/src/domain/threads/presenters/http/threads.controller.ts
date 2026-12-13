import {
  Controller,
  Post,
  Get,
  Param,
  ParseUUIDPipe,
  Body,
  Delete,
  Patch,
  HttpCode,
  HttpStatus,
  Query,
  Logger,
} from '@nestjs/common';
import { UUID } from 'crypto';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import {
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiTags,
  ApiBody,
  ApiExtraModels,
  ApiQuery,
} from '@nestjs/swagger';
import { CreateThreadUseCase } from 'src/domain/threads/application/use-cases/create-thread/create-thread.use-case';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindAllThreadsUseCase } from 'src/domain/threads/application/use-cases/find-all-threads/find-all-threads.use-case';
import { DeleteThreadUseCase } from 'src/domain/threads/application/use-cases/delete-thread/delete-thread.use-case';
import { CreateThreadCommand } from 'src/domain/threads/application/use-cases/create-thread/create-thread.command';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import { FindAllThreadsQuery } from 'src/domain/threads/application/use-cases/find-all-threads/find-all-threads.query';
import { DeleteThreadCommand } from 'src/domain/threads/application/use-cases/delete-thread/delete-thread.command';
import { UpdateThreadTitleUseCase } from 'src/domain/threads/application/use-cases/update-thread-title/update-thread-title.use-case';
import { UpdateThreadTitleCommand } from 'src/domain/threads/application/use-cases/update-thread-title/update-thread-title.command';

import { CreateThreadDto } from 'src/domain/threads/presenters/http/dtos/create-thread.dto';
import { UpdateThreadTitleDto } from 'src/domain/threads/presenters/http/dtos/update-thread-title.dto';
import { AssignThreadWorkspaceDto } from 'src/domain/threads/presenters/http/dtos/assign-thread-workspace.dto';
import { AssignThreadToWorkspaceUseCase } from 'src/domain/threads/application/use-cases/assign-thread-to-workspace/assign-thread-to-workspace.use-case';
import { AssignThreadToWorkspaceCommand } from 'src/domain/threads/application/use-cases/assign-thread-to-workspace/assign-thread-to-workspace.command';
import { GetThreadResponseDto } from 'src/domain/threads/presenters/http/dtos/get-thread-response/get-thread-response.dto';
import { GetThreadsResponseDtoItem } from 'src/domain/threads/presenters/http/dtos/get-threads-response-item.dto';
import { GetThreadsResponseDto } from 'src/domain/threads/presenters/http/dtos/get-threads-response.dto';
import { FindAllThreadsQueryParamsDto } from 'src/domain/threads/presenters/http/dtos/find-all-threads-query-params.dto';
import { GetThreadDtoMapper } from './mappers/get-thread.mapper';
import { GetThreadsDtoMapper } from './mappers/get-threads.mapper';
import {
  toCreateThreadOrigin,
  toIsRoutineFilter,
} from './mappers/thread-origin.mapper';
import { GetThreadPiiMasksUseCase } from 'src/domain/thread-pii-masks/application/use-cases/get-thread-pii-masks/get-thread-pii-masks.use-case';
import { GetThreadPiiMasksQuery } from 'src/domain/thread-pii-masks/application/use-cases/get-thread-pii-masks/get-thread-pii-masks.query';
import { UnmaskThreadPiiMaskUseCase } from 'src/domain/thread-pii-masks/application/use-cases/unmask-thread-pii-mask/unmask-thread-pii-mask.use-case';
import { UnmaskThreadPiiMaskCommand } from 'src/domain/thread-pii-masks/application/use-cases/unmask-thread-pii-mask/unmask-thread-pii-mask.command';
import { PiiMaskResponseDto } from 'src/domain/thread-pii-masks/presenters/http/dtos/pii-mask-response.dto';
import { PiiMaskDtoMapper } from 'src/domain/thread-pii-masks/presenters/http/mappers/pii-mask.mapper';
import { GetMcpIntegrationsByIdsUseCase } from 'src/domain/mcp/application/use-cases/get-mcp-integrations-by-ids/get-mcp-integrations-by-ids.use-case';
import { GetMcpIntegrationsByIdsQuery } from 'src/domain/mcp/application/use-cases/get-mcp-integrations-by-ids/get-mcp-integrations-by-ids.query';
import { RequireAcademyCertificate } from 'src/iam/academy-access/application/decorators/academy-certificate.decorator';
import { SurfaceScope } from 'src/config/surface-scope';
import { RequireSurfaceScope } from 'src/iam/authorization/application/decorators/surface-scope.decorator';

@ApiTags('threads')
@RequireAcademyCertificate()
@Controller('threads')
export class ThreadsController {
  private readonly logger = new Logger(ThreadsController.name);

  constructor(
    private readonly createThreadUseCase: CreateThreadUseCase,
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly findAllThreadsUseCase: FindAllThreadsUseCase,
    private readonly deleteThreadUseCase: DeleteThreadUseCase,
    private readonly updateThreadTitleUseCase: UpdateThreadTitleUseCase,
    private readonly assignThreadToWorkspaceUseCase: AssignThreadToWorkspaceUseCase,
    private readonly getMcpIntegrationsByIdsUseCase: GetMcpIntegrationsByIdsUseCase,
    private readonly getThreadDtoMapper: GetThreadDtoMapper,
    private readonly getThreadsDtoMapper: GetThreadsDtoMapper,
    private readonly getThreadPiiMasksUseCase: GetThreadPiiMasksUseCase,
    private readonly unmaskThreadPiiMaskUseCase: UnmaskThreadPiiMaskUseCase,
    private readonly piiMaskDtoMapper: PiiMaskDtoMapper,
  ) {}

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Post()
  @ApiOperation({ summary: 'Create a new thread' })
  @ApiBody({ type: CreateThreadDto })
  @ApiResponse({
    status: 201,
    description: 'The thread has been successfully created',
    type: GetThreadResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid model data' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async create(
    @Body() createThreadDto: CreateThreadDto,
  ): Promise<GetThreadResponseDto> {
    this.logger.log(
      {
        modelId: createThreadDto.modelId,
        mode: createThreadDto.mode,
      },
      'create',
    );
    const thread = await this.createThreadUseCase.execute(
      new CreateThreadCommand({
        modelId: createThreadDto.modelId,
        mode: createThreadDto.mode,
        isAnonymous: createThreadDto.isAnonymous,
        workspaceId: createThreadDto.workspaceId,
        origin: toCreateThreadOrigin(createThreadDto.origin),
      }),
    );
    return this.getThreadDtoMapper.toDto(thread);
  }

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Get()
  @ApiOperation({ summary: 'Get all threads for the current user' })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search threads by title',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Maximum number of threads to return (default: 50)',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Number of threads to skip (default: 0)',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns paginated threads for the current user',
    type: GetThreadsResponseDto,
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @ApiExtraModels(GetThreadsResponseDtoItem)
  async findAll(
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Query() queryParams: FindAllThreadsQueryParamsDto,
  ): Promise<GetThreadsResponseDto> {
    const { search: text, ...safeQueryParams } = queryParams;
    this.logger.log({ ...safeQueryParams, text }, 'findAll');
    const threads = await this.findAllThreadsUseCase.execute(
      new FindAllThreadsQuery(
        userId,
        undefined,
        {
          search: queryParams.search,
          workspaceId: queryParams.workspaceId,
          workspaceIds: queryParams.workspaceIds,
          isRoutine: toIsRoutineFilter(queryParams.type),
          routineId: queryParams.routineId,
        },
        { limit: queryParams.limit, offset: queryParams.offset },
      ),
    );
    return this.getThreadsDtoMapper.toPaginatedDto(threads);
  }

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Get(':id')
  @ApiOperation({ summary: 'Get a thread by ID' })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the thread to retrieve',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns the thread with the specified ID',
    type: GetThreadResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Thread not found' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<GetThreadResponseDto> {
    this.logger.log({ id }, 'findOne');
    const result = await this.findThreadUseCase.execute(
      new FindThreadQuery(id),
    );
    // By the masks, not the chat's flag: a chat whose model became
    // anonymous-only after it started has masked text, too.
    const piiMasks = await this.getThreadPiiMasksUseCase.execute(
      new GetThreadPiiMasksQuery(id),
    );
    const mcpIntegrations = await this.getMcpIntegrationsByIdsUseCase.execute(
      new GetMcpIntegrationsByIdsQuery(result.thread.mcpIntegrationIds),
    );
    return this.getThreadDtoMapper.toDto(
      result.thread,
      piiMasks,
      mcpIntegrations,
    );
  }

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a thread' })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the thread to delete',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 204,
    description: 'The thread has been successfully deleted',
  })
  @ApiResponse({ status: 404, description: 'Thread not found' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('id', ParseUUIDPipe) id: UUID): Promise<void> {
    this.logger.log({ id }, 'delete');
    await this.deleteThreadUseCase.execute(new DeleteThreadCommand(id));
  }

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Patch(':id/title')
  @ApiOperation({ summary: 'Update a thread title' })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the thread to update',
    type: 'string',
    format: 'uuid',
  })
  @ApiBody({ type: UpdateThreadTitleDto })
  @ApiResponse({
    status: 204,
    description: 'The thread title has been successfully updated',
  })
  @ApiResponse({ status: 400, description: 'Invalid title data' })
  @ApiResponse({ status: 404, description: 'Thread not found' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateTitle(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() updateThreadTitleDto: UpdateThreadTitleDto,
  ): Promise<void> {
    this.logger.log({ id, text: updateThreadTitleDto.title }, 'updateTitle');
    await this.updateThreadTitleUseCase.execute(
      new UpdateThreadTitleCommand({
        threadId: id,
        title: updateThreadTitleDto.title,
      }),
    );
  }

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Post(':id/pii-masks/:maskId/unmask')
  @ApiOperation({
    summary:
      'Permanently unmask one PII mask dictionary entry of a thread; the value is revealed to the model and no longer masked in this thread',
  })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the thread',
    type: 'string',
    format: 'uuid',
  })
  @ApiParam({
    name: 'maskId',
    description: 'The UUID of the mask dictionary entry to unmask',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'The full updated PII mask dictionary of the thread',
    type: [PiiMaskResponseDto],
  })
  @ApiResponse({ status: 404, description: 'Thread or mask not found' })
  @HttpCode(HttpStatus.OK)
  async unmaskPiiMask(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Param('maskId', ParseUUIDPipe) maskId: UUID,
  ): Promise<PiiMaskResponseDto[]> {
    this.logger.log({ id, maskId }, 'unmaskPiiMask');
    // Asserts the thread exists and belongs to the current user.
    await this.findThreadUseCase.execute(new FindThreadQuery(id));
    const masks = await this.unmaskThreadPiiMaskUseCase.execute(
      new UnmaskThreadPiiMaskCommand(id, maskId),
    );
    return this.piiMaskDtoMapper.toDtoArray(masks);
  }

  @Patch(':id/workspace')
  @ApiOperation({ summary: 'Move a thread into a workspace or out of one' })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the thread to move',
    type: 'string',
    format: 'uuid',
  })
  @ApiBody({ type: AssignThreadWorkspaceDto })
  @ApiResponse({ status: 204, description: 'The thread has been moved' })
  @ApiResponse({ status: 404, description: 'Thread or workspace not found' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async assignWorkspace(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() dto: AssignThreadWorkspaceDto,
  ): Promise<void> {
    this.logger.log({ id, workspaceId: dto.workspaceId }, 'assignWorkspace');
    await this.assignThreadToWorkspaceUseCase.execute(
      new AssignThreadToWorkspaceCommand({
        threadId: id,
        workspaceId: dto.workspaceId,
      }),
    );
  }
}
