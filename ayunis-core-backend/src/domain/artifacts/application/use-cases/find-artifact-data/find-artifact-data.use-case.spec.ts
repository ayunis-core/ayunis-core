import { randomUUID, type UUID } from 'crypto';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import type { ContextService } from 'src/common/context/services/context.service';
import { FindArtifactDataUseCase } from './find-artifact-data.use-case';
import { FindArtifactDataQuery } from './find-artifact-data.query';
import type { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import type { ArtifactDatasetsRepository } from 'src/domain/artifacts/application/ports/artifact-datasets-repository.port';
import type { ArtifactImagesRepository } from 'src/domain/artifacts/application/ports/artifact-images-repository.port';
import {
  ArtifactNotFoundError,
  ArtifactVersionNotFoundError,
} from 'src/domain/artifacts/application/artifacts.errors';
import { ArtifactDatasetStatus } from 'src/domain/artifacts/application/models/artifact-data.model';
import {
  JsxArtifact,
  SpreadsheetArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { ArtifactDataset } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';
import { SpreadsheetContent } from 'src/domain/artifacts/domain/value-objects/spreadsheet-content';

const viewerId = randomUUID();
const threadId = randomUUID();

function spreadsheet(rows: (string | number)[][]): SpreadsheetArtifact {
  const id = randomUUID();
  return new SpreadsheetArtifact({
    id,
    threadId,
    userId: viewerId,
    title: 'Haushalt',
    versions: [
      new ArtifactVersion({
        artifactId: id,
        versionNumber: 1,
        content: SpreadsheetContent.fromGrid({
          columns: ['Posten', 'Betrag'],
          rows,
        }).serialize(),
        authorType: AuthorType.USER,
      }),
    ],
  });
}

describe('FindArtifactDataUseCase', () => {
  let artifactsRepository: jest.Mocked<
    Pick<
      ArtifactsRepository,
      'findById' | 'findVersionDatasetNames' | 'findWithCurrentVersionByIds'
    >
  >;
  let datasetsRepository: jest.Mocked<
    Pick<ArtifactDatasetsRepository, 'findByNames'>
  >;
  let useCase: FindArtifactDataUseCase;
  const dashboard = new JsxArtifact({
    threadId,
    userId: viewerId,
    title: 'Wartezeiten',
    currentVersionNumber: 2,
  });
  const upload = ArtifactDataset.copy({
    artifactId: dashboard.id,
    name: 'wartezeiten',
    origin: ArtifactDatasetOrigin.UPLOAD,
    columns: ['Standort', 'Minuten'],
    rows: [['Rathaus', 12]],
  });

  function linkTo(id: UUID | null, name = 'haushalt'): ArtifactDataset {
    return new ArtifactDataset({
      artifactId: dashboard.id,
      name,
      origin: ArtifactDatasetOrigin.SPREADSHEET,
      spreadsheetArtifactId: id,
    });
  }

  function find(versionNumber?: number) {
    return useCase.execute(
      new FindArtifactDataQuery({ artifactId: dashboard.id, versionNumber }),
    );
  }

  beforeEach(() => {
    artifactsRepository = {
      findById: jest.fn().mockResolvedValue(dashboard),
      findVersionDatasetNames: jest
        .fn()
        .mockResolvedValue(['wartezeiten', 'haushalt']),
      findWithCurrentVersionByIds: jest.fn().mockResolvedValue([]),
    };
    datasetsRepository = { findByNames: jest.fn().mockResolvedValue([upload]) };
    useCase = new FindArtifactDataUseCase(
      artifactsRepository as unknown as ArtifactsRepository,
      datasetsRepository as unknown as ArtifactDatasetsRepository,
      {
        findByArtifactId: jest.fn().mockResolvedValue([]),
      } as unknown as ArtifactImagesRepository,
      {
        get: jest.fn(getFromUserContext({ userId: viewerId })),
      } as unknown as ContextService,
    );
  });

  it('returns 404 when the viewer cannot open the dashboard', async () => {
    artifactsRepository.findById.mockResolvedValue(null);

    await expect(find()).rejects.toThrow(ArtifactNotFoundError);
    expect(datasetsRepository.findByNames).not.toHaveBeenCalled();
  });

  it('returns the current values of a linked spreadsheet with formulas evaluated', async () => {
    const sheet = spreadsheet([
      ['Personal', 1200],
      ['Sachkosten', 300],
      ['Summe', '=SUM(B2:B3)'],
    ]);
    datasetsRepository.findByNames.mockResolvedValue([
      upload,
      linkTo(sheet.id),
    ]);
    artifactsRepository.findWithCurrentVersionByIds.mockResolvedValue([sheet]);

    const data = await find();

    expect(data.datasets[1]).toEqual({
      name: 'haushalt',
      origin: ArtifactDatasetOrigin.SPREADSHEET,
      status: ArtifactDatasetStatus.AVAILABLE,
      columns: ['Posten', 'Betrag'],
      rows: [
        ['Personal', 1200],
        ['Sachkosten', 300],
        ['Summe', 1500],
      ],
    });
  });

  it.each([
    ['was deleted', null],
    ['is not accessible to the viewer', randomUUID()],
  ])(
    'reports a linked spreadsheet that %s as unavailable and keeps the other datasets',
    async (_case, spreadsheetId) => {
      datasetsRepository.findByNames.mockResolvedValue([
        upload,
        linkTo(spreadsheetId),
      ]);

      const data = await find();

      expect(data.datasets).toEqual([
        {
          name: 'wartezeiten',
          origin: ArtifactDatasetOrigin.UPLOAD,
          status: ArtifactDatasetStatus.AVAILABLE,
          columns: ['Standort', 'Minuten'],
          rows: [['Rathaus', 12]],
        },
        {
          name: 'haushalt',
          origin: ArtifactDatasetOrigin.SPREADSHEET,
          status: ArtifactDatasetStatus.UNAVAILABLE,
        },
      ]);
    },
  );

  it('reports a dataset removed after the requested version as unavailable', async () => {
    const data = await find(1);

    expect(data.versionNumber).toBe(1);
    expect(data.datasets[1]).toEqual({
      name: 'haushalt',
      origin: null,
      status: ArtifactDatasetStatus.UNAVAILABLE,
    });
  });

  it('rejects a version the dashboard does not have', async () => {
    artifactsRepository.findVersionDatasetNames.mockResolvedValue(null);

    await expect(find(9)).rejects.toThrow(ArtifactVersionNotFoundError);
  });
});
