import { ApiProperty } from '@nestjs/swagger';
import { ArtifactDatasetStatus } from 'src/domain/artifacts/application/models/artifact-data.model';
import { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';
import type { ArtifactDatasetCell } from 'src/domain/artifacts/domain/artifact-dataset.entity';

export class ArtifactDatasetDataResponseDto {
  @ApiProperty({
    description: 'The name the component reads the dataset by',
    example: 'waitingTimes',
  })
  name: string;

  @ApiProperty({
    description:
      'Where the data comes from: a copied upload, a live link to a spreadsheet artifact, or data written inline. Null when the dataset no longer exists.',
    enum: ArtifactDatasetOrigin,
    enumName: 'ArtifactDatasetOrigin',
    nullable: true,
  })
  origin: ArtifactDatasetOrigin | null;

  @ApiProperty({
    description:
      'unavailable when a linked spreadsheet was deleted or the viewer cannot open it, or the dataset no longer exists',
    enum: ArtifactDatasetStatus,
    enumName: 'ArtifactDatasetStatus',
  })
  status: ArtifactDatasetStatus;

  @ApiProperty({
    description: 'Column names; null when unavailable',
    type: 'array',
    items: { type: 'string' },
    nullable: true,
  })
  columns: string[] | null;

  @ApiProperty({
    description:
      'Rows of cells in column order (formulas of linked spreadsheets evaluated); null when unavailable',
    type: 'array',
    items: {
      type: 'array',
      items: {
        oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }],
        nullable: true,
      },
    },
    nullable: true,
  })
  rows: ArtifactDatasetCell[][] | null;
}

export class ArtifactDataResponseDto {
  @ApiProperty({
    description: 'The JSX artifact',
    format: 'uuid',
  })
  artifactId: string;

  @ApiProperty({
    description: 'The version whose datasets are returned',
    example: 3,
  })
  versionNumber: number;

  @ApiProperty({
    description: 'The datasets the version reads, in binding order',
    type: [ArtifactDatasetDataResponseDto],
  })
  datasets: ArtifactDatasetDataResponseDto[];
}
