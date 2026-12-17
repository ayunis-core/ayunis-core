import type { ArtifactResponseDto } from '@ayunis/api-client/schemas';
import { fetchCheckedDatasets } from '@/widgets/jsx-artifact-renderer/api/fetchJsxCheckInputs';
import { describeJsxCheck } from '@/widgets/jsx-artifact-renderer/lib/describeJsxCheck';
import { renderJsxCheck } from '@/widgets/jsx-artifact-renderer/lib/renderJsxCheck';
import { renderWhileVisible } from '@/widgets/jsx-artifact-renderer/lib/renderWhileVisible';
import {
  textOutcome,
  type ArtifactCheckContext,
  type ArtifactCheckOutcome,
} from '@/widgets/jsx-artifact-renderer/model/artifactCheck';

/**
 * `check_artifact` on a JSX artifact: renders the version in this browser the
 * way the preview does and describes what went wrong for the model.
 */
export async function checkJsxArtifact(
  artifact: ArtifactResponseDto,
  requestedVersion: number | undefined,
  context: ArtifactCheckContext,
): Promise<ArtifactCheckOutcome> {
  const { signal } = context;
  const versionNumber = requestedVersion ?? artifact.currentVersionNumber;
  const version = artifact.versions?.find(
    (v) => v.versionNumber === versionNumber,
  );
  if (!version) {
    return textOutcome(
      `Version ${versionNumber} of artifact ${artifact.id} doesn't exist. The current version is ${artifact.currentVersionNumber}.`,
    );
  }
  const datasets = await fetchCheckedDatasets(
    artifact.id,
    versionNumber,
    signal,
  );
  const render = await renderWhileVisible(
    (attempt) =>
      renderJsxCheck({
        source: version.content,
        datasets: datasets ?? [],
        colorScheme: context.colorScheme,
        language: context.language,
        screenshot: context.screenshot,
        signal: attempt,
      }),
    signal,
  );
  const result = describeJsxCheck(
    {
      title: artifact.title,
      versionNumber,
      datasets,
      screenshotFailed: context.screenshot && render.screenshot === null,
    },
    render,
  );
  return {
    result,
    screenshots: render.screenshot
      ? [
          new File([render.screenshot], 'check-artifact.png', {
            type: 'image/png',
          }),
        ]
      : [],
  };
}
