import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface AppErrorBoundaryProps {
  onReturnHome?: () => void;
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string | null;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: null };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred in the stadium.',
    };
  }

  override componentDidCatch(_error: Error, _errorInfo: React.ErrorInfo): void {
    // Saved local progress remains untouched; UI presents safe recovery actions.
  }

  private handleResetView = () => {
    this.setState({ hasError: false, message: null });
    this.props.onReturnHome?.();
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#070c18] px-4 py-8 text-white">
        <div className="broadcast-card max-w-md w-full rounded-3xl p-6 text-center space-y-4 border border-rose-500/30">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/40">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="font-display text-xl font-bold text-white">
            Match View Interrupted
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {this.state.message ??
              'Something interrupted this screen. Your saved career stats and match history remain safe.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleResetView}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-navy-950 hover:bg-emerald-300 transition"
            >
              <Home className="h-4 w-4" />
              Return Home
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 transition"
            >
              <RotateCcw className="h-4 w-4" />
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
