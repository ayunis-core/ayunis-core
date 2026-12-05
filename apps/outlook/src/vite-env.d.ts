interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
}

interface Window {
  /** Set by the backend's `/config.js`, which the task pane loads first. */
  readonly __RUNTIME_CONFIG__?: Readonly<Record<string, string | undefined>>;
}
