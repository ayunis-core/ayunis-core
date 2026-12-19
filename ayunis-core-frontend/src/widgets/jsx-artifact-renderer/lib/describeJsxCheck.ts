import type { SandboxDataset } from '@ayunis/artifact-sandbox/srcdoc';
import {
  CHECK_READY_TIMEOUT_MS,
  CHECK_VIEWPORT,
  type JsxCheckRender,
} from '@/widgets/jsx-artifact-renderer/model/jsxCheck';
import { shortenSandboxError } from '@/widgets/jsx-artifact-renderer/lib/shortenSandboxError';

const MAX_ERRORS = 5;
// "TypeError: …", "Unhandled rejection: …": already says what it is.
const NAMED_ERROR = /^([\w$]*Error|Unhandled rejection):/;

export interface JsxCheckSubject {
  readonly title: string;
  readonly versionNumber: number;
  /** The version's datasets as the app loaded them; null when that failed. */
  readonly datasets: readonly SandboxDataset[] | null;
  /** A screenshot was meant to go along but could not be taken. */
  readonly screenshotFailed: boolean;
}

export function errorProblems(errors: readonly string[]): string[] {
  const problems = errors.slice(0, MAX_ERRORS).map((error) => {
    const text = shortenSandboxError(error);
    return NAMED_ERROR.test(text) ? text : `Error: ${text}`;
  });
  if (errors.length > MAX_ERRORS) {
    problems.push(`${errors.length - MAX_ERRORS} more errors.`);
  }
  return problems;
}

function datasetProblems(
  datasets: readonly SandboxDataset[],
  unavailableReads: readonly string[],
): string[] {
  const bound = new Set(datasets.map(({ name }) => name));
  const unavailable = datasets
    .filter(({ status }) => status === 'unavailable')
    .map(
      ({ name }) =>
        `Dataset "${name}" is unavailable: it links a spreadsheet that was deleted or the user can't open, or its data no longer exists. That part of the artifact shows a placeholder.`,
    );
  const unbound = unavailableReads
    .filter((name) => !bound.has(name))
    .map(
      (name) =>
        `The code reads dataset "${name}" with useData, but this version has no dataset of that name. Bound: ${
          bound.size > 0 ? [...bound].map((n) => `"${n}"`).join(', ') : 'none'
        }.`,
    );
  return [...unavailable, ...unbound];
}

function renderProblems(render: JsxCheckRender): string[] {
  if (render.rendered || render.errors.length > 0) return [];
  return [
    `The artifact did not finish rendering within ${CHECK_READY_TIMEOUT_MS / 1000} seconds and reported no error.`,
  ];
}

/** The check's result for the model: what went wrong, or that nothing did. */
export function describeJsxCheck(
  subject: JsxCheckSubject,
  render: JsxCheckRender,
): string {
  const heading = `Checked version ${subject.versionNumber} of "${subject.title}" at ${CHECK_VIEWPORT.width} × ${CHECK_VIEWPORT.height} px.`;
  const problems = [
    ...errorProblems(render.errors),
    ...renderProblems(render),
    ...(subject.datasets === null
      ? [
          "The artifact's data could not be loaded, so every dataset showed as unavailable. This is not a problem in the code.",
        ]
      : datasetProblems(subject.datasets, render.unavailableReads)),
  ];
  const lines =
    problems.length === 0
      ? [heading, 'No problems found.']
      : [heading, 'Problems:', ...problems.map((problem) => `- ${problem}`)];
  if (subject.screenshotFailed) {
    lines.push('No screenshot is attached: it could not be taken.');
  }
  return lines.join('\n');
}
