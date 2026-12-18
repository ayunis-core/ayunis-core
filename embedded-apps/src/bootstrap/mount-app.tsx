import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import type { AppDefinition, AppRuntime } from './define-app';

let mounted: object | undefined;

class MountedApp<Runtime extends AppRuntime> {
  private readonly controller = new AbortController();
  private runtime?: Runtime;
  private root?: Root;
  private disposed = false;
  private initializing = false;
  constructor(
    private readonly app: AppDefinition<Runtime>,
    private readonly container: HTMLElement,
  ) {}

  readonly dispose = () => {
    if (this.disposed) return;
    this.disposed = true;
    this.controller.abort();
    try {
      this.root?.unmount();
    } finally {
      try {
        this.runtime?.dispose();
      } finally {
        if (!this.initializing) this.releaseMount();
      }
    }
  };

  releaseMount() {
    if (mounted === this) mounted = undefined;
  }

  async start() {
    if (this.disposed) return;
    this.initializing = true;
    let created: Runtime;
    try {
      created = await this.app.auth(this.controller.signal);
    } finally {
      this.initializing = false;
    }
    if (this.disposed) {
      try {
        created.dispose();
      } finally {
        this.releaseMount();
      }
      return;
    }
    this.runtime = created;
    this.root = createRoot(this.container, {
      onUncaughtError: (error) => {
        this.dispose();
        console.error(error);
      },
    });
    this.root.render(
      <StrictMode>
        <I18nextProvider i18n={created.i18n}>
          {this.app.render(created)}
        </I18nextProvider>
      </StrictMode>,
    );
  }
}

export function mountApp<Runtime extends AppRuntime>({
  app,
  container,
}: {
  readonly app: AppDefinition<Runtime>;
  readonly container: HTMLElement;
}) {
  // Generated requests use a single transport in this JavaScript realm.
  if (mounted)
    throw new Error('Dispose the mounted app before mounting another');
  const instance = new MountedApp(app, container);
  mounted = instance;
  const ready = Promise.resolve()
    .then(() => instance.start())
    .catch((error: unknown) => {
      try {
        instance.dispose();
      } finally {
        instance.releaseMount();
      }
      throw error;
    });
  return { ready, dispose: instance.dispose };
}
