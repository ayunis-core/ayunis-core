import { Controller, Get, Header } from '@nestjs/common';
import { IsCloudUseCase } from 'src/app/application/use-cases/is-cloud/is-cloud.use-case';
import { IsRegistrationDisabledUseCase } from 'src/app/application/use-cases/is-registration-disabled/is-registration-disabled.use-case';
import { GetFrontendRuntimeConfigUseCase } from 'src/app/application/use-cases/get-frontend-runtime-config/get-frontend-runtime-config.use-case';
import {
  ApiExcludeEndpoint,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { IsCloudResponseDto } from 'src/app/presenters/http/dtos/is-cloud-response.dto';
import { FeatureTogglesResponseDto } from 'src/app/presenters/http/dtos/feature-toggles-response.dto';
import { Public } from 'src/common/guards/public.guard';
import { SurfaceScope } from 'src/config/surface-scope';
import { RequireSurfaceScope } from 'src/iam/authorization/application/decorators/surface-scope.decorator';
import { GetFeatureTogglesUseCase } from 'src/iam/feature-flags/application/use-cases/get-feature-toggles/get-feature-toggles.use-case';

@ApiTags('app')
@Controller()
export class AppController {
  constructor(
    private readonly isCloudUseCase: IsCloudUseCase,
    private readonly isRegistrationDisabledUseCase: IsRegistrationDisabledUseCase,
    private readonly getFrontendRuntimeConfigUseCase: GetFrontendRuntimeConfigUseCase,
    private readonly getFeatureTogglesUseCase: GetFeatureTogglesUseCase,
  ) {}

  // Serves the SPA's runtime environment (see frontend.config.ts). Loaded by
  // index.html before the app bundle; the route wins over the static
  // dev-stub copy because the surface handlers are registered in
  // onModuleInit, after controller routes. Excluded from the
  // global /api prefix in main.ts and from the OpenAPI spec (not part of the
  // public API, keeps the schema-drift check quiet).
  @Public()
  @ApiExcludeEndpoint()
  @Get('config.js')
  @Header('Content-Type', 'application/javascript; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  frontendRuntimeConfig(): string {
    const values = this.getFrontendRuntimeConfigUseCase.execute();
    return `window.__RUNTIME_CONFIG__ = Object.freeze(${JSON.stringify(values)});`;
  }

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Check if the deployment is running in a cloud environment',
  })
  @ApiResponse({
    status: 200,
    description: 'Cloud deployment status',
    type: IsCloudResponseDto,
  })
  isCloud(): IsCloudResponseDto {
    return {
      isCloud: this.isCloudUseCase.execute(),
      isRegistrationDisabled: this.isRegistrationDisabledUseCase.execute(),
    };
  }

  @Public()
  @Get('health')
  @ApiOperation({
    summary: 'Check if the deployment is healthy',
  })
  @ApiResponse({
    status: 200,
    description: 'Health status',
  })
  health(): { status: 'healthy' | 'unhealthy' } {
    return {
      status: 'healthy',
    };
  }

  // The chat of the Outlook and Excel add-ins reads the toggles too.
  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Get('feature-toggles')
  @ApiOperation({
    summary: "Get the feature toggle states for the caller's organization",
  })
  @ApiResponse({
    status: 200,
    description: 'Feature toggle states',
    type: FeatureTogglesResponseDto,
  })
  async featureToggles(): Promise<FeatureTogglesResponseDto> {
    return await this.getFeatureTogglesUseCase.execute();
  }
}
