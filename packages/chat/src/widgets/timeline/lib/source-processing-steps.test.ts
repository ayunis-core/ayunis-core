import { expect, it } from 'vitest';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import {
  sourceImportSteps,
  sourceProcessingSteps,
} from './source-processing-steps';

const source = (update: object) =>
  ({
    id: 'source-1',
    name: 'budget.pdf',
    status: 'processing',
    ...update,
  }) as unknown as GetThreadResponseDto['sources'][number];

it('lists a file being read with the pages the worker reported', () => {
  const steps = sourceProcessingSteps(
    [
      source({}),
      source({ id: 'source-2', name: 'minutes.wav', fileType: 'audio' }),
    ],
    [
      {
        sourceId: 'source-1',
        stage: 'extracting',
        completed: 12,
        unit: 'pages',
      },
    ],
  );

  expect(steps).toMatchObject([
    {
      sourceName: 'budget.pdf',
      stage: 'extracting',
      completed: 12,
      unit: 'pages',
      status: 'in_progress',
      isAudio: false,
    },
    { sourceName: 'minutes.wav', stage: 'queued', isAudio: true },
  ]);
});

it.each(['ready', 'failed', 'reindexing'])(
  'leaves out a file that is %s, so the progress ends with the work',
  (status) => {
    expect(sourceProcessingSteps([source({ status })])).toEqual([]);
  },
);

it('keeps a file a run waits for listed once it is processed, with how it ended', () => {
  const steps = sourceImportSteps(
    [
      { id: 'source-1', name: 'Bauantrag.pdf', fileType: 'pdf' },
      { id: 'source-2', name: 'Sitzung.wav', fileType: 'audio' },
      { id: 'source-3', name: 'Haushalt.xlsx' },
    ],
    [
      { sourceId: 'source-1', stage: 'ready' },
      { sourceId: 'source-2', stage: 'failed' },
    ],
  );

  expect(steps).toMatchObject([
    { sourceName: 'Bauantrag.pdf', stage: 'ready', status: 'done' },
    {
      sourceName: 'Sitzung.wav',
      stage: 'failed',
      status: 'error',
      isAudio: true,
    },
    { sourceName: 'Haushalt.xlsx', stage: 'queued', status: 'in_progress' },
  ]);
});
