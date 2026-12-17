import { Injectable } from '@nestjs/common';
import {
  type ArtifactData,
  type ArtifactDatasetData,
  ArtifactDatasetStatus,
} from 'src/domain/artifacts/application/models/artifact-data.model';
import {
  ArtifactDataResponseDto,
  ArtifactDatasetDataResponseDto,
  ArtifactImageDataResponseDto,
} from 'src/domain/artifacts/presenters/http/dtos/artifact-data-response.dto';

@Injectable()
export class ArtifactDataDtoMapper {
  toDto(data: ArtifactData): ArtifactDataResponseDto {
    const dto = new ArtifactDataResponseDto();
    dto.artifactId = data.artifactId;
    dto.versionNumber = data.versionNumber;
    dto.datasets = data.datasets.map((dataset) => this.toDatasetDto(dataset));
    dto.images = data.images.map((image) =>
      Object.assign(new ArtifactImageDataResponseDto(), image),
    );
    return dto;
  }

  private toDatasetDto(
    dataset: ArtifactDatasetData,
  ): ArtifactDatasetDataResponseDto {
    const dto = new ArtifactDatasetDataResponseDto();
    dto.name = dataset.name;
    dto.origin = dataset.origin;
    dto.status = dataset.status;
    const available = dataset.status === ArtifactDatasetStatus.AVAILABLE;
    dto.columns = available ? dataset.columns : null;
    dto.rows = available ? dataset.rows : null;
    return dto;
  }
}
