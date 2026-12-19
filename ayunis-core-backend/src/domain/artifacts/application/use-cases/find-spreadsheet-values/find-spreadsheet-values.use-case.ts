import { Injectable, Logger } from '@nestjs/common';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import {
  ArtifactNotFoundError,
  ArtifactTypeMismatchError,
  ArtifactVersionNotFoundError,
  UnexpectedArtifactError,
} from 'src/domain/artifacts/application/artifacts.errors';
import {
  evaluateSpreadsheetValues,
  type SpreadsheetValues,
} from 'src/domain/artifacts/application/util/spreadsheet-values.util';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { FindSpreadsheetValuesQuery } from './find-spreadsheet-values.query';

export interface SpreadsheetArtifactValues extends SpreadsheetValues {
  title: string;
  versionNumber: number;
}

/** The current values of a spreadsheet artifact, with formulas evaluated. */
@Injectable()
export class FindSpreadsheetValuesUseCase {
  private readonly logger = new Logger(FindSpreadsheetValuesUseCase.name);

  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(
    query: FindSpreadsheetValuesQuery,
  ): Promise<SpreadsheetArtifactValues> {
    this.logger.log(
      { artifactId: query.artifactId },
      'Finding spreadsheet values',
    );
    const { userId } = getRequiredUserContext(this.contextService);

    const found = await this.artifactsRepository.findWithCurrentVersionByIds(
      [query.artifactId],
      userId,
    );
    const artifact = found.at(0);
    if (!artifact) {
      throw new ArtifactNotFoundError(query.artifactId);
    }
    if (artifact.type !== ArtifactType.SPREADSHEET) {
      throw new ArtifactTypeMismatchError(
        artifact.id,
        ArtifactType.SPREADSHEET,
        artifact.type,
      );
    }
    const currentVersion = artifact.versions.at(0);
    if (!currentVersion) {
      throw new ArtifactVersionNotFoundError(
        artifact.id,
        artifact.currentVersionNumber,
      );
    }

    return {
      title: artifact.title,
      versionNumber: artifact.currentVersionNumber,
      ...evaluateSpreadsheetValues(currentVersion.content),
    };
  }
}
