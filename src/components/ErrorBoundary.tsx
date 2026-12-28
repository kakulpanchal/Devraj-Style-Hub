import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#111111] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E4E1DA] rounded-xl p-8 space-y-4">
            <h1 className="font-display text-2xl font-semibold">Something interrupted your session</h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              We caught an unexpected error while loading DEVRAJ STYLE HUB. Please reload the page or sign in again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-lg hover:bg-[#27272A] transition-colors"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
