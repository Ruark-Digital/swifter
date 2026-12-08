import React from "react";

interface SurfaceErrorBoundaryProps {
  children: React.ReactNode;
}

interface SurfaceErrorBoundaryState {
  hasError: boolean;
}

// Per-surface boundary (per D-06): a surface that throws renders nothing, and the
// message's markdown stays as the fallback.
export class SurfaceErrorBoundary extends React.Component<
  SurfaceErrorBoundaryProps,
  SurfaceErrorBoundaryState
> {
  state: SurfaceErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SurfaceErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("[a2ui] surface render failed", error);
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}
