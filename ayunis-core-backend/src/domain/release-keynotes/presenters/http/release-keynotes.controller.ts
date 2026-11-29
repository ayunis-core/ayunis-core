import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RequireFeature } from 'src/common/guards/feature.guard';
import { FeatureFlag } from 'src/config/features.config';
import { FindMyReleaseKeynoteStateUseCase } from 'src/domain/release-keynotes/application/use-cases/find-my-release-keynote-state/find-my-release-keynote-state.use-case';
import { MarkReleaseKeynoteSeenCommand } from 'src/domain/release-keynotes/application/use-cases/mark-release-keynote-seen/mark-release-keynote-seen.command';
import { MarkReleaseKeynoteSeenUseCase } from 'src/domain/release-keynotes/application/use-cases/mark-release-keynote-seen/mark-release-keynote-seen.use-case';
import { ReleaseKeynoteParamsDto } from './dto/release-keynote-params.dto';
import { ReleaseKeynoteStateResponseDto } from './dto/release-keynote-state-response.dto';

@ApiTags('release-keynotes')
@RequireFeature(FeatureFlag.ReleaseKeynotes)
@Controller('release-keynotes')
export class ReleaseKeynotesController {
  private readonly logger = new Logger(ReleaseKeynotesController.name);

  constructor(
    private readonly findMyReleaseKeynoteStateUseCase: FindMyReleaseKeynoteStateUseCase,
    private readonly markReleaseKeynoteSeenUseCase: MarkReleaseKeynoteSeenUseCase,
  ) {}

  @Get('state')
  @ApiOperation({
    summary: 'Get what the frontend needs to pick a keynote for the user',
  })
  @ApiResponse({ status: 200, type: ReleaseKeynoteStateResponseDto })
  async findState(): Promise<ReleaseKeynoteStateResponseDto> {
    const state = await this.findMyReleaseKeynoteStateUseCase.execute();
    return {
      joinedAt: state.joinedAt.toISOString(),
      seenKeys: state.seenKeys,
    };
  }

  @Post(':key/seen')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark a keynote seen for the current user' })
  @ApiResponse({ status: 204 })
  async markSeen(@Param() { key }: ReleaseKeynoteParamsDto): Promise<void> {
    this.logger.log({ key }, 'markSeen');
    await this.markReleaseKeynoteSeenUseCase.execute(
      new MarkReleaseKeynoteSeenCommand(key),
    );
  }
}
