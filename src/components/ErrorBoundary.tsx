import React from 'react';

type Props = { children: React.ReactNode };
type State = { hasError: boolean };

/**
 * Catches render-time errors anywhere below it and shows a friendly, themed
 * fallback instead of a blank white screen. Wraps the whole app.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: unknown) {
    // Surface for local debugging / future error-reporting integration.
    console.error('Unhandled UI error:', error, info);
  }

  handleReload = () => {
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center font-sans text-ink">
        <p className="font-mono text-5xl font-black tracking-tight">Oops</p>
        <h1 className="mt-3 text-2xl font-black tracking-tight">Something went wrong</h1>
        <p className="mt-2 max-w-md text-ink-muted">
          An unexpected error interrupted the page. Reloading usually fixes it — your saved progress is safe.
        </p>
        <button
          type="button"
          onClick={this.handleReload}
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-contrast px-5 py-2.5 text-sm font-bold text-contrast-fg transition-colors hover:bg-accent hover:text-accent-fg"
        >
          Reload Lattice
        </button>
      </div>
    );
  }
}
