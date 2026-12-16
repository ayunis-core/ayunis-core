import { randomUUID } from 'crypto';
import { InspectDataToolHandler } from './inspect-data-tool.handler';
import { InspectDataTool } from 'src/domain/tools/domain/tools/inspect-data-tool.entity';
import { AuthorizedCsvSourceResolverService } from 'src/domain/tools/application/services/authorized-csv-source-resolver.service';
import type { GetThreadSourcesUseCase } from 'src/domain/threads/application/use-cases/get-thread-sources/get-thread-sources.use-case';
import type { FindSpreadsheetValuesUseCase } from 'src/domain/artifacts/application/use-cases/find-spreadsheet-values/find-spreadsheet-values.use-case';
import { ArtifactNotFoundError } from 'src/domain/artifacts/application/artifacts.errors';
import { CSVDataSource } from 'src/domain/sources/domain/sources/data-source.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { MAX_ANONYMOUS_TOOL_RESULT_LENGTH } from 'src/common/util/tool-result-limits';

const threadId = randomUUID();
const REMARKS = ['geschlossen', '4'];
const orgId = randomUUID();

describe('InspectDataToolHandler', () => {
  const tool = new InspectDataTool();
  let threadSources: CSVDataSource[];
  let findSpreadsheetValues: jest.Mocked<
    Pick<FindSpreadsheetValuesUseCase, 'execute'>
  >;
  let handler: InspectDataToolHandler;

  beforeEach(() => {
    threadSources = [];
    findSpreadsheetValues = { execute: jest.fn() };
    handler = new InspectDataToolHandler(
      new AuthorizedCsvSourceResolverService({
        execute: jest.fn(() => Promise.resolve(threadSources)),
      } as unknown as GetThreadSourcesUseCase),
      findSpreadsheetValues as unknown as FindSpreadsheetValuesUseCase,
    );
  });

  async function inspect(input: Record<string, unknown>) {
    const result = await handler.execute({
      tool,
      input,
      context: { orgId, threadId },
    });
    return JSON.parse(result) as Record<string, unknown>;
  }

  it('describes a data source by its columns, types, row count and five sample rows', async () => {
    const source = new CSVDataSource({
      name: 'wartezeiten.csv',
      status: SourceStatus.READY,
      data: {
        headers: ['Standort', 'Minuten', 'Bemerkung'],
        rows: Array.from({ length: 8 }, (_, i) => [
          `Standort ${i}`,
          String(i * 3),
          REMARKS[i] ?? '',
        ]),
      },
    });
    threadSources = [source];

    const result = await inspect({ data_source_id: source.id });

    expect(result).toMatchObject({
      rowCount: 8,
      columns: [
        { name: 'Standort', type: 'text' },
        { name: 'Minuten', type: 'number' },
        { name: 'Bemerkung', type: 'mixed' },
      ],
    });
    expect(result.sampleRows).toHaveLength(5);
    expect((result.sampleRows as unknown[][])[0]).toEqual([
      'Standort 0',
      0,
      'geschlossen',
    ]);
  });

  it('lists as many columns as fit when even the column names exceed the tool-result limit', async () => {
    const question = (i: number) =>
      `Frage ${i}: Wie zufrieden sind Sie insgesamt mit der telefonischen, persönlichen und digitalen Erreichbarkeit der Bürgerdienste, Bürgerbüros und Fachämter in Ihrem Stadtteil?`;
    const source = new CSVDataSource({
      name: 'umfrage.csv',
      status: SourceStatus.READY,
      data: {
        headers: Array.from({ length: 400 }, (_, i) => question(i)),
        rows: [Array.from({ length: 400 }, () => '3')],
      },
    });
    threadSources = [source];

    const result = await handler.execute({
      tool,
      input: { data_source_id: source.id },
      context: { orgId, threadId },
    });

    expect(result.length).toBeLessThan(MAX_ANONYMOUS_TOOL_RESULT_LENGTH);
    const { columns } = JSON.parse(result) as { columns: { name: string }[] };
    expect(columns.length).toBeGreaterThan(0);
    expect(columns[0].name).toBe(question(0));
  });

  it('reports a spreadsheet the user cannot open so the model can correct its call', async () => {
    findSpreadsheetValues.execute.mockRejectedValue(
      new ArtifactNotFoundError('x'),
    );

    await expect(
      inspect({ spreadsheet_artifact_id: randomUUID() }),
    ).rejects.toMatchObject({ exposeToLLM: true });
  });

  it('asks for exactly one of the two sources', async () => {
    await expect(
      inspect({
        data_source_id: randomUUID(),
        spreadsheet_artifact_id: randomUUID(),
      }),
    ).rejects.toThrow(ToolExecutionFailedError);
  });

  it('marks its result as personal data, so anonymous chats mask the samples', () => {
    expect(tool.returnsPii).toBe(true);
  });
});
