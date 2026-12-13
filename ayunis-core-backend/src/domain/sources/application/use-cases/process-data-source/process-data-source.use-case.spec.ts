import { randomUUID } from 'crypto';
import type { Job } from 'bullmq';
import type { DataSourceProcessingJobData } from 'src/domain/sources/application/ports/data-source-processing.port';
import type { SourceRepository } from 'src/domain/sources/application/ports/source.repository';
import { createMockSourceRepository } from 'src/domain/sources/application/testing/source.fixtures';
import type { SpreadsheetParserPort } from 'src/domain/sources/application/ports/spreadsheet-parser.port';
import type { MarkSourceFailedUseCase } from 'src/domain/sources/application/use-cases/mark-source-failed/mark-source-failed.use-case';
import type { StoredSourceFileService } from 'src/domain/sources/application/services/stored-source-file.service';
import type { DeleteObjectUseCase } from 'src/domain/storage/application/use-cases/delete-object/delete-object.use-case';
import { CSVDataSource } from 'src/domain/sources/domain/sources/data-source.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { ProcessDataSourceCommand } from './process-data-source.command';
import { ProcessDataSourceUseCase } from './process-data-source.use-case';

function fileBuffer(): Buffer {
  return Buffer.from('file-bytes');
}

describe('ProcessDataSourceUseCase', () => {
  const orgId = randomUUID();
  const userId = randomUUID();

  let sourceRepository: jest.Mocked<SourceRepository>;
  let parser: jest.Mocked<SpreadsheetParserPort>;
  let markSourceFailed: jest.Mocked<MarkSourceFailedUseCase>;
  let storedFiles: jest.Mocked<StoredSourceFileService>;
  let deleteObject: jest.Mocked<DeleteObjectUseCase>;
  let useCase: ProcessDataSourceUseCase;

  // Ends the job the way its consumer does.
  async function process(job: Job<DataSourceProcessingJobData>) {
    const { failure } = await useCase.execute(
      new ProcessDataSourceCommand(job),
    );
    if (failure) throw failure;
  }

  function processingSource(name: string): CSVDataSource {
    return new CSVDataSource({
      name,
      data: { headers: [], rows: [] },
      status: SourceStatus.PROCESSING,
      processingStartedAt: new Date(),
    });
  }

  function jobFor(
    data: Partial<DataSourceProcessingJobData>,
    opts: { finalAttempt?: boolean } = {},
  ): Job<DataSourceProcessingJobData> {
    return {
      id: 'job-1',
      data: {
        uploadId: randomUUID(),
        orgId,
        userId,
        minioPath: `${orgId}/processing/x/haushalt.xlsx`,
        fileName: 'haushalt.xlsx',
        kind: 'spreadsheet',
        targets: [],
        ...data,
      },
      attemptsMade: opts.finalAttempt ? 2 : 0,
      opts: { attempts: 3 },
      updateProgress: jest.fn().mockResolvedValue(undefined),
    } as unknown as Job<DataSourceProcessingJobData>;
  }

  beforeEach(() => {
    sourceRepository = createMockSourceRepository();
    parser = {
      parseWorkbook: jest.fn(),
      parseCsv: jest.fn(),
    } as unknown as jest.Mocked<SpreadsheetParserPort>;
    markSourceFailed = {
      execute: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<MarkSourceFailedUseCase>;
    storedFiles = {
      read: jest.fn().mockResolvedValue(fileBuffer()),
      readRetained: jest.fn().mockResolvedValue(fileBuffer()),
    } as unknown as jest.Mocked<StoredSourceFileService>;
    deleteObject = {
      execute: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<DeleteObjectUseCase>;

    useCase = new ProcessDataSourceUseCase(
      storedFiles,
      deleteObject,
      sourceRepository,
      parser,
      markSourceFailed,
    );
  });

  it('fills each source with its sheet data and flips it to READY', async () => {
    const first = processingSource('haushalt_Plan_2026.csv');
    const second = processingSource('haushalt_Plan_2027.csv');
    sourceRepository.findById.mockImplementation((id) =>
      Promise.resolve(
        [first, second].find((source) => source.id === id) ?? null,
      ),
    );
    parser.parseWorkbook.mockResolvedValue([
      { sheetName: 'Plan 2026', headers: ['Jahr'], rows: [['2026']] },
      { sheetName: 'Plan 2027', headers: ['Jahr'], rows: [['2027']] },
    ]);

    await process(
      jobFor({
        expectedETag: 'verified',
        targets: [
          { sourceId: first.id, sheetName: 'Plan 2026' },
          { sourceId: second.id, sheetName: 'Plan 2027' },
        ],
      }),
    );

    expect(storedFiles.read).toHaveBeenCalledWith(
      expect.any(String),
      undefined,
      'verified',
    );
    expect(sourceRepository.updateCsvSourceData).toHaveBeenCalledWith(
      first.id,
      { headers: ['Jahr'], rows: [['2026']] },
    );
    expect(sourceRepository.updateCsvSourceData).toHaveBeenCalledWith(
      second.id,
      { headers: ['Jahr'], rows: [['2027']] },
    );
    expect(sourceRepository.updateStatusConditionally).toHaveBeenCalledWith(
      first.id,
      SourceStatus.PROCESSING,
      SourceStatus.READY,
      { processingError: null },
    );
    expect(deleteObject.execute).toHaveBeenCalledTimes(1);
    expect(markSourceFailed.execute).not.toHaveBeenCalled();
  });

  it('parses CSV files through the CSV worker task', async () => {
    const source = processingSource('einwohner.csv');
    sourceRepository.findById.mockResolvedValue(source);
    parser.parseCsv.mockResolvedValue({
      headers: ['Name'],
      rows: [['Alice']],
    });

    await process(
      jobFor({
        kind: 'csv',
        targets: [{ sourceId: source.id, sheetName: null }],
      }),
    );

    expect(parser.parseCsv).toHaveBeenCalled();
    expect(parser.parseWorkbook).not.toHaveBeenCalled();
    expect(sourceRepository.updateCsvSourceData).toHaveBeenCalledWith(
      source.id,
      { headers: ['Name'], rows: [['Alice']] },
    );
  });

  it('never flips READY when the source was deleted mid-processing', async () => {
    const source = processingSource('haushalt.csv');
    sourceRepository.findById.mockResolvedValue(source);
    parser.parseWorkbook.mockResolvedValue([
      { sheetName: 'A', headers: ['H'], rows: [['v']] },
    ]);
    // The guarded UPDATE affects zero rows — the source row is gone.
    sourceRepository.updateCsvSourceData.mockResolvedValue(false);

    await process(
      jobFor({ targets: [{ sourceId: source.id, sheetName: 'A' }] }),
    );

    expect(sourceRepository.updateStatusConditionally).not.toHaveBeenCalled();
    expect(markSourceFailed.execute).not.toHaveBeenCalled();
  });

  it('skips a target whose heartbeat refresh finds no processing row', async () => {
    const source = processingSource('haushalt.csv');
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.refreshProcessingHeartbeat.mockResolvedValue(false);

    await process(
      jobFor({ targets: [{ sourceId: source.id, sheetName: 'A' }] }),
    );

    expect(parser.parseWorkbook).not.toHaveBeenCalled();
    expect(sourceRepository.updateCsvSourceData).not.toHaveBeenCalled();
    expect(deleteObject.execute).toHaveBeenCalledTimes(1);
  });

  it('marks a source FAILED when its sheet was dropped as empty', async () => {
    const source = processingSource('haushalt_Leer.csv');
    sourceRepository.findById.mockResolvedValue(source);
    parser.parseWorkbook.mockResolvedValue([]);

    await process(
      jobFor({ targets: [{ sourceId: source.id, sheetName: 'Leer' }] }),
    );

    expect(markSourceFailed.execute).toHaveBeenCalledWith(
      expect.objectContaining({ sourceId: source.id }),
    );
    expect(sourceRepository.updateStatusConditionally).not.toHaveBeenCalled();
  });

  it('skips the parse entirely when no source is still processing', async () => {
    sourceRepository.findById.mockResolvedValue(null);

    await process(
      jobFor({ targets: [{ sourceId: randomUUID(), sheetName: 'A' }] }),
    );

    expect(parser.parseWorkbook).not.toHaveBeenCalled();
    expect(deleteObject.execute).toHaveBeenCalledTimes(1);
  });

  it('marks still-processing sources FAILED on the final attempt and cleans up', async () => {
    const source = processingSource('haushalt.csv');
    sourceRepository.findById.mockResolvedValue(source);
    parser.parseWorkbook.mockRejectedValue(new Error('corrupt workbook'));

    await expect(
      process(
        jobFor(
          { targets: [{ sourceId: source.id, sheetName: 'A' }] },
          { finalAttempt: true },
        ),
      ),
    ).rejects.toThrow('corrupt workbook');

    expect(markSourceFailed.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId: source.id,
        errorMessage: 'corrupt workbook',
      }),
    );
    expect(deleteObject.execute).toHaveBeenCalledTimes(1);
  });

  it('rethrows without marking sources FAILED when retries remain', async () => {
    const source = processingSource('haushalt.csv');
    sourceRepository.findById.mockResolvedValue(source);
    parser.parseWorkbook.mockRejectedValue(new Error('transient minio error'));

    await expect(
      process(jobFor({ targets: [{ sourceId: source.id, sheetName: 'A' }] })),
    ).rejects.toThrow();

    expect(markSourceFailed.execute).not.toHaveBeenCalled();
    expect(deleteObject.execute).not.toHaveBeenCalled();
  });
});
