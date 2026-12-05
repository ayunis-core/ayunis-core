import Appsignal from '@appsignal/javascript';
import type { Span } from '@appsignal/javascript';

// The package does not re-export its hook types (only Breadcrumb and Span).
type Override = (span: Span) => Span | false;
import {
  installWindowErrorReporting,
  sendErrorReport,
} from './appsignal-request-reporting';
import { runtimeEnv } from '@/shared/config/runtime-env';

/**
 * Expected browser noise, matched against the error message (AppSignal
 * `ignoreErrors`). Mirrors the backend policy of not alerting on expected
 * client behavior: cancelled requests, network blips and ResizeObserver
 * warnings are not actionable incidents (AYC-539).
 */
export const ignoredErrorPatterns: RegExp[] = [
  // Aborted fetch/XHR: "The user aborted a request." (Chrome), "The
  // operation was aborted." (Firefox), "Fetch is aborted" (Safari),
  // "signal is aborted without reason" (AbortController default).
  /\baborted\b/i,
  // Axios CanceledError, thrown when a request is cancelled on unmount
  // or navigation.
  /^canceled$/i,
  // Network blips: Chrome fetch, Firefox fetch, axios, Safari fetch.
  // Anchored: Vite's "Failed to fetch dynamically imported module" must
  // stay reportable — it is the unrecovered-deploy-skew signal the
  // ErrorBoundary deliberately reports after chunk-reload recovery fails.
  /^Failed to fetch$/i,
  /NetworkError/i,
  /Network Error/i,
  /^Load failed$/i,
  // Spec-mandated benign warning, surfaces as a window error event.
  /ResizeObserver loop/i,
  // Suspected injected wallet script in AYC-1207: the app has no wallet code,
  // but the page-origin frame cannot be classified by the extension override.
  // Match only the observed message so other window.ethereum errors stay visible.
  /^undefined is not an object \(evaluating 'window\.ethereum\.selectedAddress = undefined'\)$/,
  // Microsoft Safe Links scanners pre-open emailed links in CefSharp, whose
  // .NET JS bridge rejects with this plain string. A string rejection has
  // no stack for the extension-frame override to classify (AYC-1173).
  /^Object Not Found Matching Id:\d+, MethodName:\w+, ParamCount:\d+$/,
];

/**
 * Strips the deployment-specific origin from backtrace paths so all
 * environments report `assets/<chunk>.js`. CI uploads sourcemaps under
 * exactly these names (see the sourcemaps job in build-images.yml), which
 * is what lets one build's maps resolve traces from every hostname.
 */
export const backtracePathMatchers: RegExp[] = [
  /https?:\/\/[^/]+\/(assets\/[^\s?#]+)/,
];

const extensionUrlPattern =
  /(?:chrome|moz|safari|safari-web|ms-browser)-extension:\/\//;

/**
 * True when the topmost frame with a location is extension-injected —
 * the error originated in browser-extension code, not ours.
 */
export function isBrowserExtensionError(span: Span): boolean {
  const backtrace = span.getError()?.backtrace ?? [];
  const originFrame = backtrace.find((line) => line.includes('://'));
  return originFrame !== undefined && extensionUrlPattern.test(originFrame);
}

// Returning false is how an AppSignal Override drops a span.
export const dropBrowserExtensionErrors: Override = (span) =>
  isBrowserExtensionError(span) ? false : span;

/**
 * Browsers failing the runtime check in index.html are unsupported: they get
 * the outdated-browser banner (AYC-1597), and their errors stem from the
 * missing APIs, e.g. Tiptap calling `Array.prototype.findLast` (AYC-2314).
 */
export const dropUnsupportedBrowserErrors: Override = (span) =>
  document.documentElement.hasAttribute('data-unsupported-browser')
    ? false
    : span;

let contextTags: Record<string, string> = {};

/** Ids only — no names, emails or chat content (same policy as the backend). */
export function setAppsignalTags(tags: {
  userId?: string;
  orgId?: string;
}): void {
  contextTags = {
    ...(tags.userId ? { user_id: tags.userId } : {}),
    ...(tags.orgId ? { org_id: tags.orgId } : {}),
  };
}

export function clearAppsignalTags(): void {
  contextTags = {};
}

export function applyContextTags(span: Span): Span {
  return span.setTags(contextTags);
}

let appsignal: Appsignal | undefined;

export function initAppsignal() {
  const key = runtimeEnv('VITE_APPSIGNAL_FRONTEND_KEY');

  if (import.meta.env.PROD && key) {
    appsignal = new Appsignal({
      key,
      // Baked in at build time (Dockerfile build arg), matching the
      // APP_REVISION the backend reports — incidents map to deploys and
      // to the sourcemaps CI uploaded for this revision.
      revision:
        (import.meta.env.VITE_APP_REVISION as string | undefined) || undefined,
      ignoreErrors: ignoredErrorPatterns,
      matchBacktracePaths: backtracePathMatchers,
    });
    appsignal.addDecorator(applyContextTags);
    appsignal.addOverride(dropBrowserExtensionErrors);
    appsignal.addOverride(dropUnsupportedBrowserErrors);
    // Captures uncaught errors and unhandled promise rejections
    installWindowErrorReporting(appsignal);
  }
}

/**
 * Reports an error to AppSignal. No-ops when the client is not initialized
 * (development, or no frontend key configured at runtime).
 */
export function reportError(
  error: Error,
  params?: Record<string, unknown>,
): void {
  if (appsignal) void sendErrorReport(appsignal, error, params);
}

/**
 * Builds the report for React's `onRecoverableError`. React wraps the real
 * failure in a generic error (e.g. #520) whose own stack is React internals,
 * so report the `cause` and keep the wrapper message as a param (AYC-1206).
 * `route` must be a route template, never a resolved path with ids.
 */
export function recoverableErrorReport(
  error: unknown,
  errorInfo: { componentStack?: string },
  route: string | undefined,
): { error: Error; params: Record<string, unknown> } {
  const wrapper = error instanceof Error ? error : new Error(String(error));
  return {
    error: wrapper.cause instanceof Error ? wrapper.cause : wrapper,
    params: {
      recoveredFrom: wrapper.message,
      componentStack: errorInfo.componentStack,
      route,
    },
  };
}
