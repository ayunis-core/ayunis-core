import { isAxiosError } from 'axios';
import type { ColorScheme } from '@ayunis/artifact-sandbox/srcdoc';
import type { ArtifactResponseDto } from '@ayunis/api-client/schemas';
import {
  fetchCheckedArtifact,
  fetchCheckedDatasets,
} from '@/widgets/jsx-artifact-renderer/api/fetchJsxCheckInputs';
import { describeJsxCheck } from '@/widgets/jsx-artifact-renderer/lib/describeJsxCheck';
import {
  renderJsxCheck,
  type JsxCheckInput,
} from '@/widgets/jsx-artifact-renderer/lib/renderJsxCheck';
import type { JsxCheckRender } from '@/widgets/jsx-artifact-renderer/model/jsxCheck';

export interface JsxCheckContext {
  readonly colorScheme: ColorScheme;
  readonly language: string;
  /** Only for a model that can view images, outside anonymous chats. */
  readonly screenshot: boolean;
  readonly signal: AbortSignal;
}

export interface JsxCheckOutcome {
  readonly result: string;
  readonly screenshot: File | null;
}

interface CheckedVersion {
  readonly artifact: ArtifactResponseDto;
  readonly versionNumber: number;
  readonly source: string;
}

/** The version to check, or why there is none, for the model. */
type VersionLookup =
  { readonly version: CheckedVersion } | { readonly problem: string };

function textOutcome(result: string): JsxCheckOutcome {
  return { result, screenshot: null };
}

function readParams(params: Record<string, unknown>) {
  const { artifact_id: artifactId, version } = params;
  return {
    artifactId: typeof artifactId === 'string' ? artifactId : '',
    version: typeof version === 'number' ? version : undefined,
  };
}

function pickVersion(
  artifact: ArtifactResponseDto,
  requested: number | undefined,
): VersionLookup {
  if (artifact.type !== 'jsx') {
    return {
      problem: `Artifact ${artifact.id} is a ${artifact.type} artifact. check_artifact only checks JSX artifacts.`,
    };
  }
  const versionNumber = requested ?? artifact.currentVersionNumber;
  const version = artifact.versions?.find(
    (v) => v.versionNumber === versionNumber,
  );
  if (!version) {
    return {
      problem: `Version ${versionNumber} of artifact ${artifact.id} doesn't exist. The current version is ${artifact.currentVersionNumber}.`,
    };
  }
  return { version: { artifact, versionNumber, source: version.content } };
}

async function loadVersion(
  artifactId: string,
  requested: number | undefined,
  signal: AbortSignal,
): Promise<VersionLookup> {
  try {
    return pickVersion(
      await fetchCheckedArtifact(artifactId, signal),
      requested,
    );
  } catch (error) {
    if (signal.aborted) throw error;
    const status = isAxiosError(error) ? error.response?.status : undefined;
    return {
      problem:
        status === 404 || status === 400
          ? `Artifact ${artifactId} was not found.`
          : `The check could not load artifact ${artifactId}. Try again.`,
    };
  }
}

function whenVisible(signal: AbortSignal): Promise<void> {
  if (document.visibilityState === 'visible') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const done = () => {
      document.removeEventListener('visibilitychange', onChange);
      signal.removeEventListener('abort', onAbort);
    };
    const onChange = () => {
      if (document.visibilityState !== 'visible') return;
      done();
      resolve();
    };
    const onAbort = () => {
      done();
      reject(new DOMException('The check was cancelled.', 'AbortError'));
    };
    document.addEventListener('visibilitychange', onChange);
    signal.addEventListener('abort', onAbort);
  });
}

/**
 * A hidden tab paints no frames, so a preview rendered there comes out empty
 * or never finishes its screenshot. The check renders while the tab is
 * visible and starts over when the tab is hidden before it is done.
 */
async function renderWhileVisible(
  input: Omit<JsxCheckInput, 'signal'>,
  signal: AbortSignal,
): Promise<JsxCheckRender> {
  for (;;) {
    await whenVisible(signal);
    const attempt = new AbortController();
    const stop = () => attempt.abort();
    const onHidden = () => {
      if (document.visibilityState !== 'visible') stop();
    };
    signal.addEventListener('abort', stop);
    document.addEventListener('visibilitychange', onHidden);
    try {
      return await renderJsxCheck({ ...input, signal: attempt.signal });
    } catch (error) {
      if (signal.aborted || !attempt.signal.aborted) throw error;
    } finally {
      signal.removeEventListener('abort', stop);
      document.removeEventListener('visibilitychange', onHidden);
    }
  }
}

/**
 * `check_artifact`: renders a JSX artifact version in this browser the way
 * the preview does and describes what went wrong for the model.
 */
export async function checkJsxArtifact(
  params: Record<string, unknown>,
  context: JsxCheckContext,
): Promise<JsxCheckOutcome> {
  const { signal } = context;
  const { artifactId, version } = readParams(params);
  const lookup = await loadVersion(artifactId, version, signal);
  if ('problem' in lookup) return textOutcome(lookup.problem);
  const checked = lookup.version;
  const datasets = await fetchCheckedDatasets(
    artifactId,
    checked.versionNumber,
    signal,
  );
  const render = await renderWhileVisible(
    {
      source: checked.source,
      datasets: datasets ?? [],
      colorScheme: context.colorScheme,
      language: context.language,
      screenshot: context.screenshot,
    },
    signal,
  );
  const result = describeJsxCheck(
    {
      title: checked.artifact.title,
      versionNumber: checked.versionNumber,
      datasets,
      screenshotFailed: context.screenshot && render.screenshot === null,
    },
    render,
  );
  const screenshot =
    render.screenshot &&
    new File([render.screenshot], 'check-artifact.png', { type: 'image/png' });
  return { result, screenshot };
}
