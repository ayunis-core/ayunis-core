import { randomUUID } from 'crypto';
import { JsxDatasetBindingsService } from './jsx-dataset-bindings.service';
import { AuthorizedCsvSourceResolverService } from 'src/domain/tools/application/services/authorized-csv-source-resolver.service';
import type { GetThreadSourcesUseCase } from 'src/domain/threads/application/use-cases/get-thread-sources/get-thread-sources.use-case';
import { CSVDataSource } from 'src/domain/sources/domain/sources/data-source.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { ArtifactDatasetTooLargeError } from 'src/domain/artifacts/domain/artifact-dataset.errors';
import { ARTIFACT_DATASET_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';
import { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';

const threadId = randomUUID();

function upload(rows: string[][]): CSVDataSource {
  return new CSVDataSource({
    name: 'wartezeiten.csv',
    status: SourceStatus.READY,
    data: { headers: ['Standort', 'Minuten', 'Kennziffer'], rows },
  });
}

describe('JsxDatasetBindingsService', () => {
  let threadSources: CSVDataSource[];
  let service: JsxDatasetBindingsService;

  beforeEach(() => {
    threadSources = [];
    const getThreadSources = {
      execute: jest.fn(() => Promise.resolve(threadSources)),
    } as unknown as GetThreadSourcesUseCase;
    service = new JsxDatasetBindingsService(
      new AuthorizedCsvSourceResolverService(getThreadSources),
    );
  });

  function resolve(datasets: Record<string, unknown>[]) {
    return service.resolve({
      toolName: 'create_jsx',
      threadId,
      datasets: datasets as never,
    });
  }

  it('copies an attached upload with typed cells', async () => {
    const source = upload([
      ['Rathaus', '12', '007'],
      ['Nord', '7,5', ''],
    ]);
    threadSources = [source];

    const [binding] = (await resolve([
      { name: 'wartezeiten', data_source_id: source.id },
    ]))!;

    expect(binding).toEqual({
      kind: 'copy',
      name: 'wartezeiten',
      origin: ArtifactDatasetOrigin.UPLOAD,
      columns: ['Standort', 'Minuten', 'Kennziffer'],
      rows: [
        ['Rathaus', 12, '007'],
        ['Nord', 7.5, null],
      ],
    });
  });

  it('refuses a data source that is not attached to the conversation', async () => {
    await expect(
      resolve([{ name: 'fremd', data_source_id: randomUUID() }]),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('rejects an upload above the cell limit', async () => {
    const source = upload(
      Array.from({ length: ARTIFACT_DATASET_LIMITS.maxCells / 3 + 1 }, () => [
        'Rathaus',
        '1',
        '1',
      ]),
    );
    threadSources = [source];

    await expect(
      resolve([{ name: 'export', data_source_id: source.id }]),
    ).rejects.toThrow(ArtifactDatasetTooLargeError);
  });

  it.each([
    [
      {
        name: 'beides',
        data_source_id: randomUUID(),
        columns: ['a'],
        rows: [],
      },
    ],
    [{ name: 'nichts' }],
    [{ name: 'halb', columns: ['a'] }],
  ])('asks for exactly one source per dataset: %p', async (dataset) => {
    await expect(resolve([dataset])).rejects.toThrow(/Dataset "\w+"/);
  });
});
