import type {
  GetThreadResponseDto,
  ImportedSourceResponseDto,
  SourceProcessingProgressDto,
} from '@ayunis/api-client/schemas';
import type {
  AgentRunUnit,
  SourceProcessingTimelineStep,
} from '#/widgets/timeline/model/types.ts';

/** One step per file that is still being processed. */
export function sourceProcessingSteps(
  sources: GetThreadResponseDto['sources'],
  progress: SourceProcessingProgressDto[] = [],
): SourceProcessingTimelineStep[] {
  return sources
    .filter((source) => source.status === 'processing')
    .map((source) =>
      sourceProcessingStep(
        {
          id: source.id,
          name: source.name,
          isAudio: 'fileType' in source && source.fileType === 'audio',
        },
        progress,
      ),
    );
}

/**
 * One step per file a run waits for. A file that is done shows how it ended
 * until the run continues.
 */
export function sourceImportSteps(
  sources: readonly ImportedSourceResponseDto[],
  progress: SourceProcessingProgressDto[] = [],
): SourceProcessingTimelineStep[] {
  return sources.map((source) => {
    const step = sourceProcessingStep(
      { ...source, isAudio: source.fileType === 'audio' },
      progress,
    );
    if (step.stage === 'ready') return { ...step, status: 'done' };
    if (step.stage === 'failed') return { ...step, status: 'error' };
    return step;
  });
}

function sourceProcessingStep(
  source: { id: string; name: string; isAudio: boolean },
  progress: SourceProcessingProgressDto[],
): SourceProcessingTimelineStep {
  const reported = progress.find((item) => item.sourceId === source.id);
  return {
    kind: 'source_processing',
    key: `source-${source.id}`,
    sourceName: source.name,
    isAudio: source.isAudio,
    stage: reported?.stage ?? 'queued',
    completed: reported?.completed,
    unit: reported?.unit,
    status: 'in_progress',
  };
}

export function sourceProcessingRun(
  steps: SourceProcessingTimelineStep[],
): AgentRunUnit {
  return {
    kind: 'agent-run',
    key: 'source-processing',
    isStreaming: true,
    blocks: [{ kind: 'activity', key: 'source-processing-steps', steps }],
  };
}
