import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { UUID } from 'crypto';
import { BaseRecord } from 'src/common/db/base-record';
import { ArtifactRecord } from './artifact.record';
import { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';
import type { ArtifactDatasetCell } from 'src/domain/artifacts/domain/artifact-dataset.entity';

@Entity({ name: 'artifact_datasets' })
@Unique(['artifactId', 'name'])
export class ArtifactDatasetRecord extends BaseRecord {
  @Column({ type: 'varchar' })
  artifactId: UUID;

  @ManyToOne(() => ArtifactRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'artifactId' })
  artifact: ArtifactRecord;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'enum', enum: ArtifactDatasetOrigin })
  origin: ArtifactDatasetOrigin;

  @Column({ type: 'jsonb', nullable: true })
  columns: string[] | null;

  @Column({ type: 'jsonb', nullable: true })
  rows: ArtifactDatasetCell[][] | null;

  @Column({ type: 'varchar', nullable: true })
  @Index()
  spreadsheetArtifactId: UUID | null;

  // A deleted spreadsheet leaves the link in place, so the view reports the
  // dataset as unavailable instead of dropping it.
  @ManyToOne(() => ArtifactRecord, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'spreadsheetArtifactId' })
  spreadsheetArtifact: ArtifactRecord | null;

  @Column({ type: 'integer', nullable: true })
  rowCount: number | null;

  @Column({ type: 'integer' })
  sizeBytes: number;
}
