import { describeError, type ParentChannel } from '../../messages';
import { SandboxMessageType } from '../../protocol';
import type { SlideDescription, SlideObject } from '../../slide-description';
import { slideStages } from '../stages';
import { describeColor } from './colors';
import { drawParts } from './draw';
import { stageMapper } from './geometry';
import type { PendingDrawing } from './pending';
import { walk, type WalkState } from './walk';

function isPending(
  entry: WalkState['entries'][number],
): entry is PendingDrawing {
  return entry.kind === 'pending';
}

/**
 * The slide on its stage as PowerPoint objects: native text, lists, tables,
 * shapes, lines and pictures, and a picture of every part that has no
 * PowerPoint object, at its place.
 */
async function describeSlide(
  slideId: string,
  stage: HTMLElement,
): Promise<SlideDescription> {
  const state: WalkState = {
    toStage: stageMapper(stage),
    entries: [],
    background: describeColor(getComputedStyle(stage).backgroundColor),
  };
  for (const child of stage.children) walk(child, state, 1);
  const drawn = await drawParts(stage, state.entries.filter(isPending));
  const objects = state.entries.flatMap((entry): SlideObject[] => {
    if (!isPending(entry)) return [entry];
    const raster = drawn.get(entry);
    return raster ? [raster] : [];
  });
  return { slideId, background: state.background, objects };
}

/** Answers the app's `deck-describe` for one slide once the fonts have loaded. */
export function listenForSlideDescribe(
  channel: Pick<ParentChannel, 'appOrigin' | 'reportDescription'>,
): void {
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as { type?: unknown; slideId?: unknown } | null;
    if (data?.type !== SandboxMessageType.DescribeSlide) return;
    const { slideId } = data;
    if (typeof slideId !== 'string') return;
    void document.fonts.ready
      .then(() => {
        const stage = slideStages().get(slideId);
        if (!stage) throw new Error(`No slide ${slideId}.`);
        return describeSlide(slideId, stage);
      })
      .then((slide) => channel.reportDescription({ slideId, slide }))
      .catch((error: unknown) =>
        channel.reportDescription({ slideId, error: describeError(error) }),
      );
  });
}
