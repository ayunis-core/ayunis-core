import {
  buildSandboxSrcdoc,
  SandboxMessageType,
  type ColorScheme,
  type SandboxDataset,
} from '@ayunis/artifact-sandbox/srcdoc';
import runtimeUrl from '@ayunis/artifact-sandbox/runtime?url';
import {
  createCheckFrame,
  listenToCheckFrame,
  stringList,
  takeScreenshot,
  waitForReports,
  type CheckHooks,
  type SandboxReport,
} from '@/widgets/jsx-artifact-renderer/lib/checkFrame';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';
import {
  CHECK_READY_TIMEOUT_MS,
  CHECK_VIEWPORT,
  type JsxCheckRender,
} from '@/widgets/jsx-artifact-renderer/model/jsxCheck';

// Charts animate in for up to 1.5 s by default.
const SETTLE_MS = 1_600;
// A failed start reports nothing after its error; the overlay just needs painting.
const AFTER_ERROR_MS = 300;
// The longest edge a model gets, so a long page is cut rather than shrunk.
const MAX_SCREENSHOT_HEIGHT = 2048;

export interface JsxCheckInput {
  readonly source: string;
  readonly datasets: readonly SandboxDataset[];
  readonly colorScheme: ColorScheme;
  readonly language: string;
  readonly screenshot: boolean;
  readonly signal: AbortSignal;
}

interface CheckState extends CheckHooks {
  rendered: boolean;
  unavailableReads: string[];
  errors: string[];
}

/** Records an error or the ready signal; false for anything else. */
function recordReport(state: CheckState, data: SandboxReport): boolean {
  if (data.type === SandboxMessageType.Error) {
    if (typeof data.message !== 'string') return false;
    if (!state.errors.includes(data.message)) state.errors.push(data.message);
    return true;
  }
  if (data.type === SandboxMessageType.Ready) {
    state.rendered = true;
    state.unavailableReads = stringList(data.unavailableDatasets);
    return true;
  }
  return false;
}

async function settle(state: CheckState, signal: AbortSignal): Promise<void> {
  await waitForReports(
    state,
    CHECK_READY_TIMEOUT_MS,
    signal,
    () => state.rendered || state.errors.length > 0,
  );
  if (state.rendered) await waitForReports(state, SETTLE_MS, signal);
  else if (state.errors.length > 0) {
    await waitForReports(state, AFTER_ERROR_MS, signal);
  }
}

/**
 * Renders a JSX artifact version like the preview does and collects what
 * went wrong: runtime errors (failed imports included) and datasets read
 * without rows. Only what the sandbox posts is read; the frame stays isolated.
 */
export async function renderJsxCheck(
  input: JsxCheckInput,
): Promise<JsxCheckRender> {
  const state: CheckState = {
    rendered: false,
    unavailableReads: [],
    errors: [],
  };
  const frame = createCheckFrame(
    buildSandboxSrcdoc({
      source: input.source,
      runtimeUrl: new URL(runtimeUrl, window.location.href).href,
      colorScheme: input.colorScheme,
      language: input.language,
    }),
    CHECK_VIEWPORT,
  );
  const stopListening = listenToCheckFrame(frame, state, (data) => {
    if (data.type !== SandboxMessageType.DataRequest) {
      return recordReport(state, data);
    }
    postToSandbox(frame, {
      type: SandboxMessageType.Data,
      datasets: input.datasets,
    });
    return false;
  });
  document.body.appendChild(frame);
  try {
    await settle(state, input.signal);
    const screenshot = input.screenshot
      ? await takeScreenshot(
          frame,
          state,
          { pixelRatio: 1, maxHeight: MAX_SCREENSHOT_HEIGHT },
          input.signal,
        )
      : null;
    return {
      rendered: state.rendered,
      errors: [...state.errors],
      unavailableReads: state.unavailableReads,
      screenshot,
    };
  } finally {
    stopListening();
    frame.remove();
  }
}
