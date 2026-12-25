import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * Last line of defence for render-time throws. Without this a single malformed
 * payload or component bug white-screens the whole dashboard, which reads to a
 * customer as "the product is down" rather than "one screen failed".
 */
export class ErrorBoundary extends Component<
  { children: ReactNode; /** A change clears a caught error (e.g. the path). */ resetKey?: string },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  componentDidUpdate(previous: { resetKey?: string }): void {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Surfaced in the instance owner's own Workers logs, not sent anywhere.
    console.error('[traks] render error:', error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="mx-auto max-w-md px-6 py-28 text-center">
        <h1 className="text-[24px]">Something went wrong</h1>
        <p className="mt-2 text-soft">
          This screen hit an unexpected error. Your analytics data is unaffected. Reloading usually
          clears it.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            onClick={() => window.location.reload()}
            className="h-[38px] rounded-[11px] bg-pri px-4 font-semibold text-onp"
          >
            Reload
          </button>
          <a
            href="/portal/sites"
            className="grid h-[38px] place-items-center rounded-[11px] px-4 font-semibold hover:bg-well"
          >
            Back to sites
          </a>
        </div>
      </div>
    );
  }
}
