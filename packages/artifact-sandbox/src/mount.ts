import {
  createElement,
  useEffect,
  type ComponentType,
  type ReactNode,
} from 'react';
import { createRoot } from 'react-dom/client';

function ReadySignal({
  onReady,
  children,
}: {
  readonly onReady: () => void;
  readonly children?: ReactNode;
}) {
  // A parent's effect runs after the whole subtree has committed.
  useEffect(onReady, [onReady]);
  return children;
}

/**
 * Render errors are not caught here: React reports them to the window's
 * error event, where the sandbox's error listener picks them up.
 */
export function mountComponent(
  container: HTMLElement,
  component: ComponentType,
  onReady: () => void,
): void {
  createRoot(container).render(
    createElement(ReadySignal, { onReady }, createElement(component)),
  );
}
