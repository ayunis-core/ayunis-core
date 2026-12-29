import { Controller, Get } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { FeatureFlag } from 'src/config/features.config';
import { ListAccessibleEnvironmentsUseCase } from 'src/domain/environments/application/use-cases/list-accessible-environments/list-accessible-environments.use-case';
import { RequireFeature } from 'src/iam/feature-flags/application/guards/feature.guard';
import { AccessibleEnvironmentResponseDto } from './dtos/accessible-environment-response.dto';
import { toAccessibleEnvironmentResponseDto } from './mappers/environment-dto.mapper';

/** For every signed-in user, unlike the admin API under `/environments`. */
@ApiTags('environments')
@Controller('accessible-environments')
@RequireFeature(FeatureFlag.RemoteEnvironments)
@ApiNotFoundResponse({ description: 'Remote environments are disabled' })
export class AccessibleEnvironmentsController {
  constructor(
    private readonly listAccessibleEnvironmentsUseCase: ListAccessibleEnvironmentsUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'List the remote environments the signed-in user may use in chats, with what each offers',
  })
  @ApiOkResponse({ type: [AccessibleEnvironmentResponseDto] })
  async list(): Promise<AccessibleEnvironmentResponseDto[]> {
    const environments = await this.listAccessibleEnvironmentsUseCase.execute();
    return environments.map((status) =>
      toAccessibleEnvironmentResponseDto(status),
    );
  }
}
