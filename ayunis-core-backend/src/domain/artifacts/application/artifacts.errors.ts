import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum ArtifactErrorCode {
  ARTIFACT_NOT_FOUND = 'ARTIFACT_NOT_FOUND',
  ARTIFACT_VERSION_NOT_FOUND = 'ARTIFACT_VERSION_NOT_FOUND',
  ARTIFACT_VERSION_CONFLICT = 'ARTIFACT_VERSION_CONFLICT',
  ARTIFACT_EXPECTED_VERSION_MISMATCH = 'ARTIFACT_EXPECTED_VERSION_MISMATCH',
  ARTIFACT_EDIT_NOT_FOUND = 'ARTIFACT_EDIT_NOT_FOUND',
  ARTIFACT_EDIT_AMBIGUOUS = 'ARTIFACT_EDIT_AMBIGUOUS',
  ARTIFACT_LETTERHEAD_NOT_SUPPORTED = 'ARTIFACT_LETTERHEAD_NOT_SUPPORTED',
  ARTIFACT_TYPE_MISMATCH = 'ARTIFACT_TYPE_MISMATCH',
  ARTIFACT_NOT_EXPORTABLE = 'ARTIFACT_NOT_EXPORTABLE',
  ARTIFACT_DATASETS_NOT_SUPPORTED = 'ARTIFACT_DATASETS_NOT_SUPPORTED',
  ARTIFACT_DATASET_NOT_FOUND = 'ARTIFACT_DATASET_NOT_FOUND',
  ARTIFACT_LINKED_SPREADSHEET_NOT_FOUND = 'ARTIFACT_LINKED_SPREADSHEET_NOT_FOUND',
  ARTIFACT_IMAGES_NOT_SUPPORTED = 'ARTIFACT_IMAGES_NOT_SUPPORTED',
  ARTIFACT_IMAGE_NOT_BOUND = 'ARTIFACT_IMAGE_NOT_BOUND',
  ARTIFACT_IMAGE_NOT_FOUND = 'ARTIFACT_IMAGE_NOT_FOUND',
  ARTIFACT_UNEXPECTED = 'ARTIFACT_UNEXPECTED',
}

export abstract class ArtifactError extends ApplicationError {
  constructor(
    message: string,
    code: ArtifactErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class ArtifactNotFoundError extends ArtifactError {
  constructor(artifactId: string, metadata?: ErrorMetadata) {
    super(
      `Artifact with ID '${artifactId}' not found`,
      ArtifactErrorCode.ARTIFACT_NOT_FOUND,
      404,
      { artifactId, ...metadata },
    );
  }
}

export class ArtifactVersionNotFoundError extends ArtifactError {
  constructor(
    artifactId: string,
    versionNumber: number,
    metadata?: ErrorMetadata,
  ) {
    super(
      `Version ${versionNumber} not found for artifact '${artifactId}'`,
      ArtifactErrorCode.ARTIFACT_VERSION_NOT_FOUND,
      404,
      { artifactId, versionNumber, ...metadata },
    );
  }
}

export class ArtifactVersionConflictError extends ArtifactError {
  constructor(artifactId: string, metadata?: ErrorMetadata) {
    super(
      `Concurrent version conflict for artifact '${artifactId}'. Please retry.`,
      ArtifactErrorCode.ARTIFACT_VERSION_CONFLICT,
      409,
      { artifactId, ...metadata },
    );
  }
}

export class ArtifactExpectedVersionMismatchError extends ArtifactError {
  constructor(
    artifactId: string,
    expectedVersion: number,
    actualVersion: number,
    metadata?: ErrorMetadata,
  ) {
    super(
      `Version conflict: you expected version ${expectedVersion} but the document is at version ${actualVersion}. ` +
        `The document has been edited since you last saw it. ` +
        `Use read_document to get the current content and version, then retry your edit.`,
      ArtifactErrorCode.ARTIFACT_EXPECTED_VERSION_MISMATCH,
      409,
      { artifactId, expectedVersion, actualVersion, ...metadata },
    );
  }
}

export class ArtifactEditNotFoundError extends ArtifactError {
  constructor(editIndex: number, oldText: string, metadata?: ErrorMetadata) {
    const preview =
      oldText.length > 80 ? oldText.substring(0, 80) + '…' : oldText;
    super(
      `Edit ${editIndex}: old_text not found in document: "${preview}"`,
      ArtifactErrorCode.ARTIFACT_EDIT_NOT_FOUND,
      400,
      { editIndex, ...metadata },
    );
  }
}

export class ArtifactEditAmbiguousError extends ArtifactError {
  constructor(editIndex: number, oldText: string, metadata?: ErrorMetadata) {
    const preview =
      oldText.length > 80 ? oldText.substring(0, 80) + '…' : oldText;
    super(
      `Edit ${editIndex}: old_text matches multiple locations in the document. Include more surrounding context to make it unambiguous: "${preview}"`,
      ArtifactErrorCode.ARTIFACT_EDIT_AMBIGUOUS,
      400,
      { editIndex, ...metadata },
    );
  }
}

export class ArtifactLetterheadNotSupportedError extends ArtifactError {
  constructor(artifactType: string, metadata?: ErrorMetadata) {
    super(
      `Letterheads are not supported for artifacts of type '${artifactType}'`,
      ArtifactErrorCode.ARTIFACT_LETTERHEAD_NOT_SUPPORTED,
      400,
      { artifactType, ...metadata },
    );
  }
}

export class ArtifactTypeMismatchError extends ArtifactError {
  constructor(
    artifactId: string,
    expectedType: string,
    actualType: string,
    metadata?: ErrorMetadata,
  ) {
    super(
      `Artifact ${artifactId} is a ${actualType} artifact, not a ${expectedType} artifact`,
      ArtifactErrorCode.ARTIFACT_TYPE_MISMATCH,
      400,
      { artifactId, expectedType, actualType, ...metadata },
    );
  }
}

export class ArtifactNotExportableError extends ArtifactError {
  constructor(artifactType: string, metadata?: ErrorMetadata) {
    super(
      `Artifacts of type '${artifactType}' cannot be exported server-side`,
      ArtifactErrorCode.ARTIFACT_NOT_EXPORTABLE,
      400,
      { artifactType, ...metadata },
    );
  }
}

export class ArtifactDatasetsNotSupportedError extends ArtifactError {
  constructor(artifactType: string, metadata?: ErrorMetadata) {
    super(
      `Datasets can only be bound to JSX artifacts and decks, not to ${artifactType} artifacts`,
      ArtifactErrorCode.ARTIFACT_DATASETS_NOT_SUPPORTED,
      400,
      { artifactType, ...metadata },
    );
  }
}

export class ArtifactDatasetNotFoundError extends ArtifactError {
  constructor(
    artifactId: string,
    name: string,
    existingNames: readonly string[],
    metadata?: ErrorMetadata,
  ) {
    const existing =
      existingNames.length > 0 ? existingNames.join(', ') : 'none';
    super(
      `Artifact '${artifactId}' has no dataset named "${name}". Its datasets: ${existing}`,
      ArtifactErrorCode.ARTIFACT_DATASET_NOT_FOUND,
      400,
      { artifactId, datasetName: name, ...metadata },
    );
  }
}

export class ArtifactLinkedSpreadsheetNotFoundError extends ArtifactError {
  constructor(spreadsheetArtifactId: string, metadata?: ErrorMetadata) {
    super(
      `Spreadsheet artifact '${spreadsheetArtifactId}' not found. Only spreadsheet artifacts you can open can be linked.`,
      ArtifactErrorCode.ARTIFACT_LINKED_SPREADSHEET_NOT_FOUND,
      404,
      { spreadsheetArtifactId, ...metadata },
    );
  }
}

export class ArtifactImagesNotSupportedError extends ArtifactError {
  constructor(artifactType: string, metadata?: ErrorMetadata) {
    super(
      `Images can only be bound to decks, not to ${artifactType} artifacts`,
      ArtifactErrorCode.ARTIFACT_IMAGES_NOT_SUPPORTED,
      400,
      { artifactType, ...metadata },
    );
  }
}

/** A write names an image to remove that the deck doesn't have. */
export class ArtifactImageNotBoundError extends ArtifactError {
  constructor(
    artifactId: string,
    name: string,
    boundNames: readonly string[],
    metadata?: ErrorMetadata,
  ) {
    const bound = boundNames.length > 0 ? boundNames.join(', ') : 'none';
    super(
      `Deck '${artifactId}' has no image named "${name}". Its images: ${bound}`,
      ArtifactErrorCode.ARTIFACT_IMAGE_NOT_BOUND,
      400,
      { artifactId, imageName: name, ...metadata },
    );
  }
}

export class ArtifactImageNotFoundError extends ArtifactError {
  constructor(artifactId: string, name: string, metadata?: ErrorMetadata) {
    super(
      `Artifact '${artifactId}' has no image named "${name}"`,
      ArtifactErrorCode.ARTIFACT_IMAGE_NOT_FOUND,
      404,
      { artifactId, imageName: name, ...metadata },
    );
  }
}

export class UnexpectedArtifactError extends ArtifactError {
  constructor(error: Error, metadata?: ErrorMetadata) {
    super(
      'Unexpected artifact error',
      ArtifactErrorCode.ARTIFACT_UNEXPECTED,
      500,
      metadata,
    );
    this.cause = error;
  }
}
