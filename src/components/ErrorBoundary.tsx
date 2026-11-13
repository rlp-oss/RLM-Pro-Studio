import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw, AlertTriangle, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null
    };
  }

  public static getDerivedStateFromError(error: Error): Partial<State> {
    const errorStr = (error?.message || error?.toString() || '').toLowerCase();
    if (
      errorStr.includes('metamask') || 
      errorStr.includes('ethereum') || 
      errorStr.includes('extension') || 
      errorStr.includes('error restoring session')
    ) {
      // Don't crash UI for external browser extension errors
      return { hasError: false, error: null, errorInfo: null };
    }
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary caught error]:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  private handleClearStorageAndReload = () => {
    try {
      localStorage.removeItem('lyria_projects');
      localStorage.removeItem('lyria_finisherStems');
    } catch {}
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center select-none">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-6 shadow-xl">
            <AlertTriangle className="w-8 h-8" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            RLM Pro Studio Safeguard
          </h1>

          <p className="text-sm text-slate-400 max-w-md mb-6 leading-relaxed">
            The studio encountered a temporary rendering issue. Your saved tracks and albums in the vault remain secure.
          </p>

          {this.state.error && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 max-w-lg w-full text-left font-mono text-[11px] text-rose-300/80 mb-6 overflow-auto max-h-32">
              {this.state.error.toString()}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={this.handleReset}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-purple-900/30 active:scale-95 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try Re-rendering
            </button>

            <button
              onClick={this.handleClearStorageAndReload}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 border border-slate-700 active:scale-95 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Recover Studio
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
