import {
  Component,
  createElement,
  Fragment,
  useEffect,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from 'react';
import { createRoot } from 'react-dom/client';
import type { DatasetStore } from './data/store';
import { DatasetStoreContext } from './data/use-data';

/** Renders nothing after an error instead of passing it on. */
class HoldErrors extends Component<
  { readonly children?: ReactNode },
  { readonly failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Whatever the component waits for before it counts as rendered. */
export interface LoadState {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => { readonly loaded: boolean };
}

export function ReadySignal({
  store,
  onReady,
  children,
}: {
  readonly store: LoadState;
  readonly onReady: () => void;
  readonly children?: ReactNode;
}) {
  const loaded = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().loaded,
  );
  // A parent's effect runs after the whole subtree has committed, so the
  // app hears "ready" only once the component has rendered with its data.
  useEffect(() => {
    if (loaded) onReady();
  }, [loaded, onReady]);
  // Before the data arrives, code that assumes rows may throw, and state
  // initialised from rows would keep the empty values. The component is
  // mounted afresh with the data, and only errors from then on count.
  return loaded
    ? createElement(Fragment, { key: 'loaded' }, children)
    : createElement(HoldErrors, { key: 'loading' }, children);
}

/**
 * Render errors are not caught here once the data is in: React reports them
 * to the window's error event, where the sandbox's error listener picks them
 * up.
 */
export function mountComponent(
  container: HTMLElement,
  component: ComponentType,
  { store, onReady }: { store: DatasetStore; onReady: () => void },
): void {
  createRoot(container).render(
    createElement(
      DatasetStoreContext.Provider,
      { value: store },
      createElement(ReadySignal, { store, onReady }, createElement(component)),
    ),
  );
}
