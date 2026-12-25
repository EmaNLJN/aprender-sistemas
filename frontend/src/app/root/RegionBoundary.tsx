import { Component, type ReactNode } from 'react';

interface RegionBoundaryProps {
  // What the console says of the part that could not be drawn.
  readonly message: string;
  readonly fallback?: ReactNode;
  // What the region shows: another value is another chance to draw it.
  readonly shown?: unknown;
  onFailed?(): void;
  readonly children: ReactNode;
}

interface RegionBoundaryState {
  readonly failed: boolean;
  readonly shown: unknown;
}

// One root for the whole workshop: without this, a page that throws takes the menu, the account and
// the notices of the unsent changes with it. A class, because React has no other way to catch.
class RegionBoundary extends Component<RegionBoundaryProps, RegionBoundaryState> {
  override state: RegionBoundaryState = { failed: false, shown: this.props.shown };

  static getDerivedStateFromError(): Pick<RegionBoundaryState, 'failed'> {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    { shown }: RegionBoundaryProps,
    state: RegionBoundaryState,
  ): RegionBoundaryState | null {
    return shown === state.shown ? null : { failed: false, shown };
  }

  override componentDidCatch(error: unknown): void {
    console.error(this.props.message, error);
    this.props.onFailed?.();
  }

  override render(): ReactNode {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

export default RegionBoundary;
