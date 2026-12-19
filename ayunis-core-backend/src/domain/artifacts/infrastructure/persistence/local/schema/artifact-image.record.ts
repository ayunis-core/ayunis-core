import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { UUID } from 'crypto';
import { BaseRecord } from 'src/common/db/base-record';
import { ArtifactRecord } from './artifact.record';

@Entity({ name: 'artifact_images' })
@Unique(['artifactId', 'name'])
export class ArtifactImageRecord extends BaseRecord {
  @Column({ type: 'varchar' })
  artifactId: UUID;

  @ManyToOne(() => ArtifactRecord, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'artifactId' })
  artifact: ArtifactRecord;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar' })
  contentType: string;

  @Column({ type: 'integer' })
  sizeBytes: number;

  @Column({ type: 'varchar' })
  storageKey: string;
}
