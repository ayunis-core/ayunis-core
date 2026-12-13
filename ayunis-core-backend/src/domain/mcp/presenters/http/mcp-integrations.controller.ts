import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBody,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { UUID } from 'crypto';
import { DeleteUserMcpConfigUseCase } from 'src/domain/mcp/application/use-cases/delete-user-mcp-config/delete-user-mcp-config.use-case';
import { DeleteUserMcpConfigCommand } from 'src/domain/mcp/application/use-cases/delete-user-mcp-config/delete-user-mcp-config.command';
import { Roles } from 'src/iam/authorization/application/decorators/roles.decorator';
import { UserRole } from 'src/common/context/role.object';
import { CreatePredefinedIntegrationDto } from 'src/domain/mcp/presenters/http/dtos/create-predefined-integration.dto';
import { CreateCustomIntegrationDto } from 'src/domain/mcp/presenters/http/dtos/create-custom-integration.dto';
import { UpdateMcpIntegrationDto } from 'src/domain/mcp/presenters/http/dtos/update-mcp-integration.dto';
import { InstallMarketplaceIntegrationDto } from 'src/domain/mcp/presenters/http/dtos/install-marketplace-integration.dto';
import { SetUserConfigDto } from 'src/domain/mcp/presenters/http/dtos/user-config.dto';
import { UserConfigResponseDto } from 'src/domain/mcp/presenters/http/dtos/user-config.dto';
import { McpIntegrationResponseDto } from 'src/domain/mcp/presenters/http/dtos/mcp-integration-response.dto';
import { ValidationResponseDto } from 'src/domain/mcp/presenters/http/dtos/validation-response.dto';
import { PredefinedConfigResponseDto } from 'src/domain/mcp/presenters/http/dtos/predefined-config-response.dto';
import { McpIntegrationResponseMapper } from './mappers/mcp-integration-response.mapper';
import { PredefinedConfigDtoMapper } from './mappers/predefined-config-dto.mapper';
import { CreateMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/create-mcp-integration/create-mcp-integration.use-case';
import { GetMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/get-mcp-integration/get-mcp-integration.use-case';
import { ListOrgMcpIntegrationsUseCase } from 'src/domain/mcp/application/use-cases/list-org-mcp-integrations/list-org-mcp-integrations.use-case';
import { ListAvailableMcpIntegrationsUseCase } from 'src/domain/mcp/application/use-cases/list-available-mcp-integrations/list-available-mcp-integrations.use-case';
import { UpdateMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/update-mcp-integration/update-mcp-integration.use-case';
import { DeleteMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/delete-mcp-integration/delete-mcp-integration.use-case';
import { EnableMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/enable-mcp-integration/enable-mcp-integration.use-case';
import { DisableMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/disable-mcp-integration/disable-mcp-integration.use-case';
import { ValidateMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/validate-mcp-integration/validate-mcp-integration.use-case';
import { ListPredefinedMcpIntegrationConfigsUseCase } from 'src/domain/mcp/application/use-cases/list-predefined-mcp-integration-configs/list-predefined-mcp-integration-configs.use-case';
import { InstallMarketplaceIntegrationUseCase } from 'src/domain/mcp/application/use-cases/install-marketplace-integration/install-marketplace-integration.use-case';
import { SetUserMcpConfigUseCase } from 'src/domain/mcp/application/use-cases/set-user-mcp-config/set-user-mcp-config.use-case';
import { GetUserMcpConfigUseCase } from 'src/domain/mcp/application/use-cases/get-user-mcp-config/get-user-mcp-config.use-case';

import { CreatePredefinedMcpIntegrationCommand } from 'src/domain/mcp/application/use-cases/create-mcp-integration/create-predefined-mcp-integration.command';
import { CreateCustomMcpIntegrationCommand } from 'src/domain/mcp/application/use-cases/create-mcp-integration/create-custom-mcp-integration.command';
import { GetMcpIntegrationQuery } from 'src/domain/mcp/application/use-cases/get-mcp-integration/get-mcp-integration.query';
import { UpdateMcpIntegrationCommand } from 'src/domain/mcp/application/use-cases/update-mcp-integration/update-mcp-integration.command';
import { DeleteMcpIntegrationCommand } from 'src/domain/mcp/application/use-cases/delete-mcp-integration/delete-mcp-integration.command';
import { EnableMcpIntegrationCommand } from 'src/domain/mcp/application/use-cases/enable-mcp-integration/enable-mcp-integration.command';
import { DisableMcpIntegrationCommand } from 'src/domain/mcp/application/use-cases/disable-mcp-integration/disable-mcp-integration.command';
import { ValidateMcpIntegrationCommand } from 'src/domain/mcp/application/use-cases/validate-mcp-integration/validate-mcp-integration.command';
import { InstallMarketplaceIntegrationCommand } from 'src/domain/mcp/application/use-cases/install-marketplace-integration/install-marketplace-integration.command';
import { SetUserMcpConfigCommand } from 'src/domain/mcp/application/use-cases/set-user-mcp-config/set-user-mcp-config.command';
import { GetUserMcpConfigQuery } from 'src/domain/mcp/application/use-cases/get-user-mcp-config/get-user-mcp-config.query';
import { CredentialFieldValue } from 'src/domain/mcp/domain/predefined-mcp-integration-config';
import { AuthorizeMcpOAuthUseCase } from 'src/domain/mcp/application/use-cases/authorize-mcp-oauth/authorize-mcp-oauth.use-case';
import { AuthorizeMcpOAuthCommand } from 'src/domain/mcp/application/use-cases/authorize-mcp-oauth/authorize-mcp-oauth.command';
import { CompleteMcpOAuthUseCase } from 'src/domain/mcp/application/use-cases/complete-mcp-oauth/complete-mcp-oauth.use-case';
import { CompleteMcpOAuthCommand } from 'src/domain/mcp/application/use-cases/complete-mcp-oauth/complete-mcp-oauth.command';
import { DisconnectMcpOAuthUseCase } from 'src/domain/mcp/application/use-cases/disconnect-mcp-oauth/disconnect-mcp-oauth.use-case';
import { DisconnectMcpOAuthCommand } from 'src/domain/mcp/application/use-cases/disconnect-mcp-oauth/disconnect-mcp-oauth.command';
import {
  CompleteMcpOAuthDto,
  McpOAuthAuthorizationUrlDto,
  McpOAuthCompleteResponseDto,
} from 'src/domain/mcp/presenters/http/dtos/mcp-oauth.dto';

@ApiTags('mcp-integrations')
@Controller('mcp-integrations')
export class McpIntegrationsController {
  private readonly logger = new Logger(McpIntegrationsController.name);

  constructor(
    private readonly createMcpIntegrationUseCase: CreateMcpIntegrationUseCase,
    private readonly getMcpIntegrationUseCase: GetMcpIntegrationUseCase,
    private readonly listOrgMcpIntegrationsUseCase: ListOrgMcpIntegrationsUseCase,
    private readonly listAvailableMcpIntegrationsUseCase: ListAvailableMcpIntegrationsUseCase,
    private readonly updateMcpIntegrationUseCase: UpdateMcpIntegrationUseCase,
    private readonly deleteMcpIntegrationUseCase: DeleteMcpIntegrationUseCase,
    private readonly enableMcpIntegrationUseCase: EnableMcpIntegrationUseCase,
    private readonly disableMcpIntegrationUseCase: DisableMcpIntegrationUseCase,
    private readonly validateMcpIntegrationUseCase: ValidateMcpIntegrationUseCase,
    private readonly listPredefinedConfigsUseCase: ListPredefinedMcpIntegrationConfigsUseCase,
    private readonly installMarketplaceIntegrationUseCase: InstallMarketplaceIntegrationUseCase,
    private readonly setUserMcpConfigUseCase: SetUserMcpConfigUseCase,
    private readonly deleteUserMcpConfigUseCase: DeleteUserMcpConfigUseCase,
    private readonly getUserMcpConfigUseCase: GetUserMcpConfigUseCase,
    private readonly responseMapper: McpIntegrationResponseMapper,
    private readonly predefinedConfigDtoMapper: PredefinedConfigDtoMapper,
    private readonly authorizeMcpOAuthUseCase: AuthorizeMcpOAuthUseCase,
    private readonly completeMcpOAuthUseCase: CompleteMcpOAuthUseCase,
    private readonly disconnectMcpOAuthUseCase: DisconnectMcpOAuthUseCase,
  ) {}

  @Post(':id/oauth/authorize')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiResponse({ status: 201, type: McpOAuthAuthorizationUrlDto })
  authorizeOAuth(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<McpOAuthAuthorizationUrlDto> {
    return this.authorizeMcpOAuthUseCase.execute(
      new AuthorizeMcpOAuthCommand(id),
    );
  }

  @Post('oauth/complete')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiResponse({ status: 201, type: McpOAuthCompleteResponseDto })
  completeOAuth(
    @Body() dto: CompleteMcpOAuthDto,
  ): Promise<McpOAuthCompleteResponseDto> {
    return this.completeMcpOAuthUseCase.execute(
      new CompleteMcpOAuthCommand(dto),
    );
  }

  @Delete(':id/oauth/authorization')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  disconnectOAuth(@Param('id', ParseUUIDPipe) id: UUID): Promise<void> {
    return this.disconnectMcpOAuthUseCase.execute(
      new DisconnectMcpOAuthCommand(id),
    );
  }

  @Post('predefined')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new predefined MCP integration' })
  @ApiBody({ type: CreatePredefinedIntegrationDto })
  @ApiResponse({
    status: 201,
    description: 'Integration created successfully',
    type: McpIntegrationResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid slug or missing required fields',
  })
  @ApiResponse({
    status: 404,
    description: 'Predefined integration slug not found',
  })
  async createPredefined(
    @Body() dto: CreatePredefinedIntegrationDto,
  ): Promise<McpIntegrationResponseDto> {
    this.logger.log({ slug: dto.slug }, 'createPredefined');

    const credentialFields: CredentialFieldValue[] = dto.configValues.map(
      (cv) => ({
        name: cv.name,
        value: cv.value,
      }),
    );

    const command = new CreatePredefinedMcpIntegrationCommand(
      dto.slug,
      credentialFields,
      dto.returnsPii,
      dto.instructions,
    );

    const integration = await this.createMcpIntegrationUseCase.execute(command);
    return this.responseMapper.toDto(integration);
  }

  @Post('custom')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new custom MCP integration' })
  @ApiBody({ type: CreateCustomIntegrationDto })
  @ApiResponse({
    status: 201,
    description: 'Integration created successfully',
    type: McpIntegrationResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid data' })
  async createCustom(
    @Body() dto: CreateCustomIntegrationDto,
  ): Promise<McpIntegrationResponseDto> {
    this.logger.log({ name: dto.name, url: dto.serverUrl }, 'createCustom');

    const configSchema = {
      authType: dto.configSchema.authType ?? 'CUSTOM',
      orgFields: dto.configSchema.orgFields,
      userFields: dto.configSchema.userFields,
      ...(dto.configSchema.oauth ? { oauth: dto.configSchema.oauth } : {}),
    };
    const command = new CreateCustomMcpIntegrationCommand(
      dto.name,
      dto.serverUrl,
      configSchema,
      dto.orgConfigValues,
      dto.returnsPii,
      dto.oauthClient,
      dto.instructions,
    );

    const integration = await this.createMcpIntegrationUseCase.execute(command);
    return this.responseMapper.toDto(integration);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List all MCP integrations for organization' })
  @ApiResponse({
    status: 200,
    description: 'List of integrations',
    type: [McpIntegrationResponseDto],
  })
  async list(): Promise<McpIntegrationResponseDto[]> {
    this.logger.log('listOrgMcpIntegrations');

    const integrations = await this.listOrgMcpIntegrationsUseCase.execute();

    return this.responseMapper.toDtoArray(integrations);
  }

  @Get('predefined/available')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'List available predefined MCP integration configurations',
  })
  @ApiResponse({
    status: 200,
    description: 'List of available predefined integrations',
    type: [PredefinedConfigResponseDto],
  })
  listPredefinedConfigs(): PredefinedConfigResponseDto[] {
    this.logger.log('listPredefinedConfigs');

    const configs = this.listPredefinedConfigsUseCase.execute();

    return this.predefinedConfigDtoMapper.toDtoArray(configs);
  }

  @Get('available')
  @ApiOperation({
    summary: 'List all available (enabled) MCP integrations for organization',
  })
  @ApiResponse({
    status: 200,
    description: 'List of available enabled integrations',
    type: [McpIntegrationResponseDto],
  })
  async listAvailable(): Promise<McpIntegrationResponseDto[]> {
    this.logger.log('listAvailableMcpIntegrations');

    const available = await this.listAvailableMcpIntegrationsUseCase.execute();

    return Promise.all(
      available.map((value) => this.responseMapper.toAvailableDto(value)),
    );
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get MCP integration by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Integration found',
    type: McpIntegrationResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Integration not found' })
  async getById(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<McpIntegrationResponseDto> {
    this.logger.log({ id }, 'getById');

    const integration = await this.getMcpIntegrationUseCase.execute(
      new GetMcpIntegrationQuery(id),
    );

    return this.responseMapper.toDto(integration);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update MCP integration' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: UpdateMcpIntegrationDto })
  @ApiResponse({
    status: 200,
    description: 'Integration updated successfully',
    type: McpIntegrationResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid data' })
  @ApiResponse({ status: 404, description: 'Integration not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() dto: UpdateMcpIntegrationDto,
  ): Promise<McpIntegrationResponseDto> {
    this.logger.log({ id }, 'update');

    const command = new UpdateMcpIntegrationCommand({
      integrationId: id,
      name: dto.name,
      serverUrl: dto.serverUrl,
      configSchema: dto.configSchema,
      credentials: dto.credentials,
      authHeaderName: dto.authHeaderName,
      returnsPii: dto.returnsPii,
      instructions: dto.instructions,
      orgConfigValues: dto.orgConfigValues,
      oauthClient: dto.oauthClient,
    });

    const integration = await this.updateMcpIntegrationUseCase.execute(command);
    return this.responseMapper.toDto(integration);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete MCP integration' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Integration deleted successfully' })
  @ApiResponse({ status: 404, description: 'Integration not found' })
  async delete(@Param('id', ParseUUIDPipe) id: UUID): Promise<void> {
    this.logger.log({ id }, 'delete');

    await this.deleteMcpIntegrationUseCase.execute(
      new DeleteMcpIntegrationCommand(id),
    );
  }

  @Post(':id/enable')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Enable MCP integration' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Integration enabled successfully',
    type: McpIntegrationResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Integration not found' })
  async enable(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<McpIntegrationResponseDto> {
    this.logger.log({ id }, 'enable');

    const integration = await this.enableMcpIntegrationUseCase.execute(
      new EnableMcpIntegrationCommand(id),
    );

    return this.responseMapper.toDto(integration);
  }

  @Post(':id/disable')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Disable MCP integration' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Integration disabled successfully',
    type: McpIntegrationResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Integration not found' })
  async disable(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<McpIntegrationResponseDto> {
    this.logger.log({ id }, 'disable');

    const integration = await this.disableMcpIntegrationUseCase.execute(
      new DisableMcpIntegrationCommand(id),
    );

    return this.responseMapper.toDto(integration);
  }

  @Post('install-from-marketplace')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Install an MCP integration from the marketplace',
  })
  @ApiBody({ type: InstallMarketplaceIntegrationDto })
  @ApiResponse({
    status: 201,
    description: 'Integration installed successfully',
    type: McpIntegrationResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Missing or invalid integration configuration',
  })
  @ApiResponse({
    status: 404,
    description: 'Marketplace integration not found',
  })
  async installFromMarketplace(
    @Body() dto: InstallMarketplaceIntegrationDto,
  ): Promise<McpIntegrationResponseDto> {
    this.logger.log({ identifier: dto.identifier }, 'installFromMarketplace');

    const command = new InstallMarketplaceIntegrationCommand(
      dto.identifier,
      dto.orgConfigValues,
      dto.returnsPii,
      dto.oauthClient,
      dto.serverUrl,
      dto.instructions,
    );

    const integration =
      await this.installMarketplaceIntegrationUseCase.execute(command);
    return this.responseMapper.toDto(integration);
  }

  @Get(':id/user-config')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get current user config for an MCP integration',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'User configuration (secret values masked)',
    type: UserConfigResponseDto,
  })
  async getUserConfig(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<UserConfigResponseDto> {
    this.logger.log({ id }, 'getUserConfig');

    return this.getUserMcpConfigUseCase.execute(new GetUserMcpConfigQuery(id));
  }

  @Delete(':id/user-config')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove current-user MCP credentials' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'User credentials removed' })
  deleteUserConfig(@Param('id', ParseUUIDPipe) id: UUID): Promise<void> {
    return this.deleteUserMcpConfigUseCase.execute(
      new DeleteUserMcpConfigCommand(id),
    );
  }

  @Patch(':id/user-config')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Set current user config for an MCP integration',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: SetUserConfigDto })
  @ApiResponse({
    status: 200,
    description: 'User configuration saved',
    type: UserConfigResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Integration has no user fields' })
  @ApiResponse({ status: 404, description: 'Integration not found' })
  async setUserConfig(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() dto: SetUserConfigDto,
  ): Promise<UserConfigResponseDto> {
    this.logger.log({ id }, 'setUserConfig');

    const command = new SetUserMcpConfigCommand(id, dto.configValues);

    return this.setUserMcpConfigUseCase.execute(command);
  }

  @Post(':id/validate')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Validate MCP integration connection' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Validation result',
    type: ValidationResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Integration not found' })
  async validate(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<ValidationResponseDto> {
    this.logger.log({ id }, 'validate');

    const result = await this.validateMcpIntegrationUseCase.execute(
      new ValidateMcpIntegrationCommand(id),
    );

    return {
      valid: result.isValid,
      capabilities: {
        tools: result.toolCount || 0,
        resources: result.resourceCount || 0,
        prompts: result.promptCount || 0,
      },
      error: result.errorMessage,
    };
  }
}
