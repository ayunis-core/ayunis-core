import { randomUUID } from 'crypto';
import { ArtifactDatasetBindingService } from './artifact-dataset-binding.service';
import type { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import type {
  ArtifactDatasetsRepository,
  ArtifactDatasetSummary,
} from 'src/domain/artifacts/application/ports/artifact-datasets-repository.port';
import type { ArtifactDatasetBinding } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import {
  ArtifactDatasetNotFoundError,
  ArtifactDatasetsNotSupportedError,
  ArtifactLinkedSpreadsheetNotFoundError,
} from 'src/domain/artifacts/application/artifacts.errors';
import {
  DocumentArtifact,
  JsxArtifact,
  SpreadsheetArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactDatasetsLimitExceededError } from 'src/domain/artifacts/domain/artifact-dataset.errors';
import { ARTIFACT_DATASET_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';
import { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';

const userId = randomUUID();
const threadId = randomUUID();

function inline(name: string): ArtifactDatasetBinding {
  return {
    kind: 'copy',
    name,
    origin: ArtifactDatasetOrigin.INLINE,
    columns: ['Monat', 'Anträge'],
    rows: [['Januar', 41]],
  };
}

function stored(name: string, sizeBytes = 100): ArtifactDatasetSummary {
  return { name, origin: ArtifactDatasetOrigin.UPLOAD, sizeBytes };
}

describe('ArtifactDatasetBindingService', () => {
  let artifactsRepository: jest.Mocked<
    Pick<
      ArtifactsRepository,
      'findVersionDatasetNames' | 'findWithCurrentVersionByIds'
    >
  >;
  let datasetsRepository: jest.Mocked<
    Pick<ArtifactDatasetsRepository, 'findSummaries'>
  >;
  let service: ArtifactDatasetBindingService;
  const dashboard = new JsxArtifact({
    threadId,
    userId,
    title: 'Wartezeiten',
    currentVersionNumber: 3,
  });

  beforeEach(() => {
    artifactsRepository = {
      findVersionDatasetNames: jest.fn().mockResolvedValue([]),
      findWithCurrentVersionByIds: jest.fn().mockResolvedValue([]),
    };
    datasetsRepository = { findSummaries: jest.fn().mockResolvedValue([]) };
    service = new ArtifactDatasetBindingService(
      artifactsRepository as unknown as ArtifactsRepository,
      datasetsRepository as unknown as ArtifactDatasetsRepository,
    );
  });

  it('keeps the datasets of the current version when a write binds none', async () => {
    artifactsRepository.findVersionDatasetNames.mockResolvedValue([
      'wartezeiten',
    ]);

    const prepared = await service.prepareForNextVersion(dashboard, userId, {});

    expect(prepared).toEqual({ datasetNames: ['wartezeiten'] });
  });

  it('adds new names, keeps replaced ones once and drops removed ones', async () => {
    artifactsRepository.findVersionDatasetNames.mockResolvedValue([
      'wartezeiten',
      'standorte',
    ]);
    datasetsRepository.findSummaries.mockResolvedValue([
      stored('wartezeiten'),
      stored('standorte'),
    ]);

    const prepared = await service.prepareForNextVersion(dashboard, userId, {
      bindings: [inline('wartezeiten'), inline('ziele')],
      removals: ['standorte'],
    });

    expect(prepared.datasetNames).toEqual(['wartezeiten', 'ziele']);
    expect(prepared.changes?.removals).toEqual(['standorte']);
    expect(prepared.changes?.upserts.map((d) => d.name)).toEqual([
      'wartezeiten',
      'ziele',
    ]);
  });

  it('refuses datasets on artifacts other than JSX', async () => {
    const document = new DocumentArtifact({ threadId, userId, title: 'Brief' });

    await expect(
      service.prepareForNextVersion(document, userId, {
        bindings: [inline('daten')],
      }),
    ).rejects.toThrow(ArtifactDatasetsNotSupportedError);
  });

  it('refuses to remove a dataset the artifact does not have', async () => {
    datasetsRepository.findSummaries.mockResolvedValue([stored('wartezeiten')]);

    await expect(
      service.prepareForNextVersion(dashboard, userId, {
        removals: ['standorte'],
      }),
    ).rejects.toThrow(ArtifactDatasetNotFoundError);
  });

  it('refuses a link to a spreadsheet the user cannot open', async () => {
    await expect(
      service.prepareForNewArtifact(dashboard, userId, {
        bindings: [
          {
            kind: 'spreadsheet-link',
            name: 'haushalt',
            spreadsheetArtifactId: randomUUID(),
          },
        ],
      }),
    ).rejects.toThrow(ArtifactLinkedSpreadsheetNotFoundError);
  });

  it('refuses a link to an artifact that is not a spreadsheet', async () => {
    const otherDashboard = new JsxArtifact({ threadId, userId, title: 'KPI' });
    artifactsRepository.findWithCurrentVersionByIds.mockResolvedValue([
      otherDashboard,
    ]);

    await expect(
      service.prepareForNewArtifact(dashboard, userId, {
        bindings: [
          {
            kind: 'spreadsheet-link',
            name: 'kpi',
            spreadsheetArtifactId: otherDashboard.id,
          },
        ],
      }),
    ).rejects.toThrow(ArtifactLinkedSpreadsheetNotFoundError);
  });

  it('links a spreadsheet the user can open', async () => {
    const spreadsheet = new SpreadsheetArtifact({
      threadId,
      userId,
      title: 'Haushalt 2027',
    });
    artifactsRepository.findWithCurrentVersionByIds.mockResolvedValue([
      spreadsheet,
    ]);

    const prepared = await service.prepareForNewArtifact(dashboard, userId, {
      bindings: [
        {
          kind: 'spreadsheet-link',
          name: 'haushalt',
          spreadsheetArtifactId: spreadsheet.id,
        },
      ],
    });

    expect(prepared.changes?.upserts[0]).toMatchObject({
      name: 'haushalt',
      origin: ArtifactDatasetOrigin.SPREADSHEET,
      spreadsheetArtifactId: spreadsheet.id,
      sizeBytes: 0,
    });
  });

  describe('per-artifact limits', () => {
    function storedUpTo(count: number, sizeBytes = 100) {
      return Array.from({ length: count }, (_, i) =>
        stored(`daten${i}`, sizeBytes),
      );
    }

    it('rejects a dataset beyond the dataset count', async () => {
      datasetsRepository.findSummaries.mockResolvedValue(
        storedUpTo(ARTIFACT_DATASET_LIMITS.maxDatasets),
      );

      await expect(
        service.prepareForNextVersion(dashboard, userId, {
          bindings: [inline('neu')],
        }),
      ).rejects.toThrow(ArtifactDatasetsLimitExceededError);
    });

    it('counts a replaced dataset once and frees what is removed', async () => {
      datasetsRepository.findSummaries.mockResolvedValue(
        storedUpTo(ARTIFACT_DATASET_LIMITS.maxDatasets),
      );

      await expect(
        service.prepareForNextVersion(dashboard, userId, {
          bindings: [inline('daten0'), inline('neu')],
          removals: ['daten1'],
        }),
      ).resolves.toBeDefined();
    });

    it('rejects copies beyond the total size of an artifact', async () => {
      const half = ARTIFACT_DATASET_LIMITS.maxTotalBytes / 2;
      datasetsRepository.findSummaries.mockResolvedValue([
        stored('januar', half),
        stored('februar', half),
      ]);

      await expect(
        service.prepareForNextVersion(dashboard, userId, {
          bindings: [inline('maerz')],
        }),
      ).rejects.toThrow(ArtifactDatasetsLimitExceededError);
    });
  });
});
