declare const __RUNNER_VERSION__: string | undefined;

/** Set by the build (package version and revision); "development" otherwise. */
export const RUNNER_VERSION =
  typeof __RUNNER_VERSION__ === 'string' ? __RUNNER_VERSION__ : 'development';
