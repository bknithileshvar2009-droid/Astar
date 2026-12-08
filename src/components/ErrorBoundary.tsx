import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  errorDetails: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    errorDetails: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    let details: string | null = null;
    try {
      const parsed = JSON.parse(message);
      if (parsed && parsed.error) {
        message = parsed.error;
        details = `Operation: ${parsed.operationType} · Path: ${parsed.path || 'root'}`;
      }
    } catch {
      // Plain error message
    }
    return {
      hasError: true,
      errorMessage: message,
      errorDetails: details,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060913] text-[#F1F5F9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0D1326] border border-[#1E293B] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#F59E0B]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold font-display">System Protection Triggered</h2>
            </div>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              {this.state.errorMessage}
            </p>
            {this.state.errorDetails && (
              <p className="text-xs font-mono text-[#64748B] bg-[#060913] p-3 rounded-lg border border-[#1E293B]">
                {this.state.errorDetails}
              </p>
            )}
            <button
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-4 py-2.5 bg-[#00E5FF] text-[#060913] font-semibold text-sm rounded-xl hover:bg-[#00E5FF]/90 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Command Center</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
