import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { AuthorizedCsvSourceResolverService } from 'src/domain/tools/application/services/authorized-csv-source-resolver.service';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { toSpreadsheetCell } from 'src/domain/tools/application/util/csv-cell.util';
import type { JsxDatasetsParameter } from 'src/domain/tools/domain/tools/jsx-dataset-params';
import type { ArtifactDatasetBinding } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import { assertDatasetCellCount } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';
import type { CSVDataSource } from 'src/domain/sources/domain/sources/data-source.entity';

type DatasetInput = JsxDatasetsParameter[number];

/**
 * Turns the `datasets` parameter of the JSX tools into bindings. Uploads are
 * read from the conversation's data sources, so only sources attached to the
 * chat can be copied, and their cells are typed like a spreadsheet import.
 */
@Injectable()
export class JsxDatasetBindingsService {
  constructor(
    private readonly authorizedCsvSourceResolver: AuthorizedCsvSourceResolverService,
  ) {}

  async resolve(params: {
    toolName: string;
    threadId: UUID;
    datasets: JsxDatasetsParameter | undefined;
  }): Promise<ArtifactDatasetBinding[] | undefined> {
    const { toolName, datasets } = params;
    if (!datasets || datasets.length === 0) return undefined;
    datasets.forEach((dataset) => assertOneSource(dataset, toolName));

    const sources = await this.resolveSources(
      datasets.flatMap((d) => (d.data_source_id ? [d.data_source_id] : [])),
      params.threadId,
      toolName,
    );
    return datasets.map((dataset) => toBinding(dataset, sources));
  }

  private async resolveSources(
    sourceIds: string[],
    threadId: UUID,
    toolName: string,
  ): Promise<Map<string, CSVDataSource>> {
    try {
      const sources = await this.authorizedCsvSourceResolver.resolve({
        threadId,
        sourceIds,
      });
      return new Map(sources.map((source) => [source.id, source]));
    } catch (error) {
      throw new ToolExecutionFailedError({
        toolName,
        message: error instanceof Error ? error.message : 'Unknown error',
        exposeToLLM: true,
      });
    }
  }
}

function assertOneSource(dataset: DatasetInput, toolName: string): void {
  const inline = dataset.columns !== undefined || dataset.rows !== undefined;
  const given = [
    dataset.data_source_id !== undefined,
    dataset.spreadsheet_artifact_id !== undefined,
    inline,
  ].filter(Boolean).length;
  let problem: string | null = null;
  if (given !== 1) {
    problem =
      'give exactly one of data_source_id, spreadsheet_artifact_id, or columns and rows';
  } else if (inline && (!dataset.columns || !dataset.rows)) {
    problem = 'inline data needs both columns and rows';
  }
  if (problem) {
    throw new ToolExecutionFailedError({
      toolName,
      message: `Dataset "${dataset.name}": ${problem}.`,
      exposeToLLM: true,
    });
  }
}

function toBinding(
  dataset: DatasetInput,
  sources: ReadonlyMap<string, CSVDataSource>,
): ArtifactDatasetBinding {
  if (dataset.spreadsheet_artifact_id) {
    return {
      kind: 'spreadsheet-link',
      name: dataset.name,
      spreadsheetArtifactId: dataset.spreadsheet_artifact_id as UUID,
    };
  }
  if (dataset.data_source_id) {
    const source = sources.get(dataset.data_source_id);
    if (!source) {
      throw new Error(`Data source ${dataset.data_source_id} was not resolved`);
    }
    assertDatasetCellCount({
      name: dataset.name,
      inline: false,
      columnCount: source.data.headers.length,
      rowCount: source.data.rows.length,
    });
    return {
      kind: 'copy',
      name: dataset.name,
      origin: ArtifactDatasetOrigin.UPLOAD,
      columns: source.data.headers,
      rows: source.data.rows.map((row) => row.map(toSpreadsheetCell)),
    };
  }
  return {
    kind: 'copy',
    name: dataset.name,
    origin: ArtifactDatasetOrigin.INLINE,
    columns: dataset.columns ?? [],
    rows: dataset.rows ?? [],
  };
}

/** One line per binding for the tool result; never the data itself. */
export function describeBindings(
  bindings: readonly ArtifactDatasetBinding[] | undefined,
  removals: readonly string[] | undefined,
): string {
  const parts = (bindings ?? []).map((binding) => {
    if (binding.kind === 'spreadsheet-link') {
      return `${binding.name} (linked spreadsheet ${binding.spreadsheetArtifactId})`;
    }
    return `${binding.name} (${binding.origin}, ${binding.rows.length} rows)`;
  });
  const lines: string[] = [];
  if (parts.length > 0) lines.push(`Bound datasets: ${parts.join(', ')}.`);
  if (removals && removals.length > 0) {
    lines.push(`Removed datasets: ${removals.join(', ')}.`);
  }
  return lines.length > 0 ? ` ${lines.join(' ')}` : '';
}
