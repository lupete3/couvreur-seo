import React from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, State> {
  state: State = {hasError: false, message: ''};

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let readable = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {error?: string; operationType?: string};
        if (parsed.error) {
          readable = parsed.error.includes('Quota exceeded')
            ? 'Le quota quotidien de la base de données est atteint. Il sera réinitialisé demain.'
            : `Opération refusée (${parsed.operationType || 'base'}). Vérifiez votre connexion Google.`;
        }
      } catch {
        // Keep original message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] p-6">
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl p-6 text-center">
            <div className="w-11 h-11 rounded-full bg-red-50 text-[#DC2626] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="font-display text-lg font-semibold text-[#0F172A]">
              Un problème est survenu
            </h1>
            <p className="text-sm text-[#475569] mt-2">{readable}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#152B47] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
