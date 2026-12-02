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
    return {
      hasError: true,
      message: error?.message || 'Error inesperado al renderizar la aplicación.',
    };
  }

  handleResetStorage = () => {
    try {
      localStorage.removeItem('movhosp_mspybs_v1');
      localStorage.removeItem('movhosp_v2');
      localStorage.removeItem('movhosp');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h1 className="text-lg font-bold">No se pudo cargar el informe</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Se produjo un error al inicializar los datos guardados ({this.state.message}).
            </p>
            <button
              type="button"
              onClick={this.handleResetStorage}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
            >
              Restablecer datos y recargar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
