import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { ARTIFACT_DATASET_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';

const DATASET_SOURCES_DESCRIPTION =
  'Each entry binds one dataset and replaces a dataset of the same name; datasets you do not mention stay bound. ' +
  'Give exactly one source per entry: data_source_id copies a CSV data source of this conversation into the artifact, so it survives when the chat is deleted; spreadsheet_artifact_id links a spreadsheet artifact live, so it always shows its current values; columns and rows write a small dataset inline. ' +
  `Never copy rows of an uploaded file or spreadsheet into columns and rows: bind it instead. Inline data is limited to ${ARTIFACT_DATASET_LIMITS.maxInlineCells} cells; a copied dataset to ${ARTIFACT_DATASET_LIMITS.maxCells} cells; an artifact to ${ARTIFACT_DATASET_LIMITS.maxDatasets} datasets.`;

const datasetItem = {
  type: 'object' as const,
  properties: {
    name: {
      type: 'string' as const,
      description:
        'The name the component reads the dataset by, e.g. "waitingTimes": a letter, then letters, digits, "_" or "-".',
    },
    data_source_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description:
        'ID of a CSV data source in this conversation (an uploaded CSV or Excel sheet, or a code_execution output) to copy.',
    },
    spreadsheet_artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'ID of a spreadsheet artifact to link live.',
    },
    columns: {
      type: 'array' as const,
      items: { type: 'string' as const },
      description: 'Column names of an inline dataset; requires rows.',
    },
    rows: {
      type: 'array' as const,
      items: {
        type: 'array' as const,
        items: {
          anyOf: [
            { type: 'string' as const },
            { type: 'number' as const },
            { type: 'boolean' as const },
            { type: 'null' as const },
          ],
        },
      },
      description:
        'Rows of an inline dataset, each an array of cells in column order; requires columns.',
    },
  },
  required: ['name'],
  additionalProperties: false,
} as const satisfies JSONSchema;

/** The `datasets` parameter shared by create_jsx, update_jsx and edit_jsx. */
export const jsxDatasetsParameter = {
  type: 'array' as const,
  maxItems: ARTIFACT_DATASET_LIMITS.maxDatasets,
  description: `Data the component reads by name with useData(name) from @ayunis/ui. ${DATASET_SOURCES_DESCRIPTION}`,
  items: datasetItem,
} as const satisfies JSONSchema;

/** The `datasets` parameter of create_deck and edit_deck. */
export const deckDatasetsParameter = {
  type: 'array' as const,
  maxItems: ARTIFACT_DATASET_LIMITS.maxDatasets,
  description: `Data the slides read by name with useData(name) from @ayunis/slides, e.g. for a SlideChart. ${DATASET_SOURCES_DESCRIPTION}`,
  items: datasetItem,
} as const satisfies JSONSchema;

export type JsxDatasetsParameter = FromSchema<typeof jsxDatasetsParameter>;

/** The `remove_datasets` parameter of update_jsx and edit_jsx. */
export const jsxRemoveDatasetsParameter = {
  type: 'array' as const,
  items: { type: 'string' as const },
  description:
    'Names of datasets the component no longer reads, to unbind and delete them.',
} as const satisfies JSONSchema;
