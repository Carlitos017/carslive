import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    return {
      hasError: true,
      message: error.message || 'Ocurrió un error inesperado en CarsLive.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-[100dvh] bg-black text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121212] border border-[#FE2C55]/40 rounded-3xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FE2C55]/15 text-[#FE2C55] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold">Algo salió mal</h1>
            <p className="text-xs text-zinc-400 break-words max-h-32 overflow-y-auto">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-xl bg-[#FE2C55] text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recargar CarsLive</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
