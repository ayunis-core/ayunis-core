import { Component, Suspense, type ReactNode } from 'react';

interface VisualBoundaryProps {
  readonly children: ReactNode;
  readonly loading: ReactNode;
  /** The visual's content without its drawing. */
  readonly fallback: ReactNode;
}

/**
 * For a visual that loads its drawing on demand. One that fails to load or to
 * draw shows its content as text instead of taking the chat down with it.
 */
export class VisualBoundary extends Component<
  VisualBoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { children, loading, fallback } = this.props;
    return this.state.failed ? (
      fallback
    ) : (
      <Suspense fallback={loading}>{children}</Suspense>
    );
  }
}
