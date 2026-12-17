import { Injectable } from '@nestjs/common';
import {
  Artifact,
  DeckArtifact,
  DiagramArtifact,
  DocumentArtifact,
  JsxArtifact,
  SpreadsheetArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact.record';
import { DocumentArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/document-artifact.record';
import { DiagramArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/diagram-artifact.record';
import { SpreadsheetArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/spreadsheet-artifact.record';
import { JsxArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/jsx-artifact.record';
import { DeckArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/deck-artifact.record';
import { ArtifactVersionMapper } from './artifact-version.mapper';

type PlainArtifactClass =
  | typeof DiagramArtifact
  | typeof SpreadsheetArtifact
  | typeof JsxArtifact
  | typeof DeckArtifact;

type PlainArtifactRecordClass =
  | typeof DiagramArtifactRecord
  | typeof SpreadsheetArtifactRecord
  | typeof JsxArtifactRecord
  | typeof DeckArtifactRecord;

// Artifact types without type-specific columns map field for field.
const PLAIN_ARTIFACT_TYPES: readonly (readonly [
  PlainArtifactClass,
  PlainArtifactRecordClass,
])[] = [
  [DiagramArtifact, DiagramArtifactRecord],
  [SpreadsheetArtifact, SpreadsheetArtifactRecord],
  [JsxArtifact, JsxArtifactRecord],
  [DeckArtifact, DeckArtifactRecord],
];

@Injectable()
export class ArtifactMapper {
  constructor(private readonly versionMapper: ArtifactVersionMapper) {}

  toDomain(record: DocumentArtifactRecord): DocumentArtifact;
  toDomain(record: DiagramArtifactRecord): DiagramArtifact;
  toDomain(record: SpreadsheetArtifactRecord): SpreadsheetArtifact;
  toDomain(record: JsxArtifactRecord): JsxArtifact;
  toDomain(record: DeckArtifactRecord): DeckArtifact;
  toDomain(record: ArtifactRecord): Artifact;
  toDomain(record: ArtifactRecord): Artifact {
    const params = {
      id: record.id,
      threadId: record.threadId,
      userId: record.userId,
      title: record.title,
      currentVersionNumber: record.currentVersionNumber,
      versions: record.versions?.map((v) => this.versionMapper.toDomain(v)),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
    if (record instanceof DocumentArtifactRecord) {
      return new DocumentArtifact({
        ...params,
        letterheadId: record.letterheadId,
      });
    }
    const pair = PLAIN_ARTIFACT_TYPES.find(
      ([, RecordClass]) => record instanceof RecordClass,
    );
    if (pair) {
      const [DomainClass] = pair;
      return new DomainClass(params);
    }
    throw new Error('Invalid artifact record type');
  }

  toRecord(domain: DocumentArtifact): DocumentArtifactRecord;
  toRecord(domain: DiagramArtifact): DiagramArtifactRecord;
  toRecord(domain: SpreadsheetArtifact): SpreadsheetArtifactRecord;
  toRecord(domain: JsxArtifact): JsxArtifactRecord;
  toRecord(domain: DeckArtifact): DeckArtifactRecord;
  toRecord(domain: Artifact): ArtifactRecord;
  toRecord(domain: Artifact): ArtifactRecord {
    const record = this.createRecord(domain);
    record.id = domain.id;
    record.threadId = domain.threadId;
    record.userId = domain.userId;
    record.title = domain.title;
    record.currentVersionNumber = domain.currentVersionNumber;
    record.versions = domain.versions.map((v) =>
      this.versionMapper.toRecord(v),
    );
    return record;
  }

  private createRecord(domain: Artifact): ArtifactRecord {
    if (domain instanceof DocumentArtifact) {
      const record = new DocumentArtifactRecord();
      record.letterheadId = domain.letterheadId;
      return record;
    }
    const pair = PLAIN_ARTIFACT_TYPES.find(
      ([DomainClass]) => domain instanceof DomainClass,
    );
    if (pair) {
      const [, RecordClass] = pair;
      return new RecordClass();
    }
    throw new Error('Invalid artifact domain type');
  }
}
