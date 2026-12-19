import type { ArtifactResponseDto } from '@ayunis/api-client/schemas';
import { fetchCheckedData } from '@/widgets/jsx-artifact-renderer/api/fetchJsxCheckInputs';
import { fetchDeckImages } from '@/widgets/deck-viewer/api/fetchDeckImages';
import { renderWhileVisible } from '@/widgets/jsx-artifact-renderer/lib/renderWhileVisible';
import {
  textOutcome,
  type ArtifactCheckContext,
  type ArtifactCheckOutcome,
} from '@/widgets/jsx-artifact-renderer/model/artifactCheck';
import {
  describeDeckCheck,
  screenshotOrder,
} from '@/widgets/deck-viewer/lib/describeDeckCheck';
import { parseDeckSlides } from '@/widgets/deck-viewer/lib/parseDeckSlides';
import { renderDeckCheck } from '@/widgets/deck-viewer/lib/renderDeckCheck';
import { selectCheckedSlides } from '@/widgets/deck-viewer/lib/selectCheckedSlides';
import type { SlideSelection } from '@/widgets/deck-viewer/model/deckCheck';

function versionSlides(artifact: ArtifactResponseDto, versionNumber: number) {
  const version = artifact.versions?.find(
    (v) => v.versionNumber === versionNumber,
  );
  return version ? parseDeckSlides(version.content) : undefined;
}

/** The slides to check, or why there are none, for the model. */
function selectSlides(
  artifact: ArtifactResponseDto,
  versionNumber: number,
  slideIds: readonly string[] | undefined,
): { selection: SlideSelection; slideCount: number } | { problem: string } {
  const slides = versionSlides(artifact, versionNumber);
  if (slides === undefined) {
    return {
      problem: `Version ${versionNumber} of artifact ${artifact.id} doesn't exist. The current version is ${artifact.currentVersionNumber}.`,
    };
  }
  if (slides === null) {
    return {
      problem: `The content of version ${versionNumber} of deck ${artifact.id} could not be read.`,
    };
  }
  const selection = selectCheckedSlides(
    slides,
    versionSlides(artifact, versionNumber - 1) ?? null,
    slideIds,
  );
  if (selection.slides.length > 0) {
    return { selection, slideCount: slides.length };
  }
  return {
    problem: `Version ${versionNumber} of "${artifact.title}" has none of the slides you asked for. Its slide IDs are in your latest create_deck, edit_deck or read_deck result.`,
  };
}

function screenshotFile(png: Blob, position: number): File {
  return new File([png], `slide-${position}.png`, { type: 'image/png' });
}

/**
 * `check_artifact` on a deck: renders the requested slides of a version, or
 * the slides it changed, in this browser and describes per slide what went
 * wrong for the model.
 */
export async function checkDeckArtifact(
  artifact: ArtifactResponseDto,
  request: {
    readonly version: number | undefined;
    readonly slideIds: readonly string[] | undefined;
  },
  context: ArtifactCheckContext,
): Promise<ArtifactCheckOutcome> {
  const { signal } = context;
  const versionNumber = request.version ?? artifact.currentVersionNumber;
  const selected = selectSlides(artifact, versionNumber, request.slideIds);
  if ('problem' in selected) return textOutcome(selected.problem);
  const { selection, slideCount } = selected;
  const data = await fetchCheckedData(artifact.id, versionNumber, signal);
  const images = data
    ? await fetchDeckImages(artifact.id, data.images, signal)
    : null;
  const render = await renderWhileVisible(
    (attempt) =>
      renderDeckCheck({
        slides: selection.slides,
        datasets: data?.datasets ?? [],
        images: images ?? [],
        colorScheme: context.colorScheme,
        language: context.language,
        screenshotOrder: context.screenshot
          ? (rendered) => screenshotOrder(selection.slides, rendered)
          : null,
        signal: attempt,
      }),
    signal,
  );
  const result = describeDeckCheck(
    {
      title: artifact.title,
      versionNumber,
      slideCount,
      selection,
      datasets: data?.datasets ?? null,
      images,
      screenshots: context.screenshot,
    },
    render,
  );
  const positions = new Map(selection.slides.map((s) => [s.id, s.position]));
  return {
    result,
    screenshots: render.screenshots.flatMap(({ slideId, png }) =>
      png ? [screenshotFile(png, positions.get(slideId) ?? 0)] : [],
    ),
  };
}
