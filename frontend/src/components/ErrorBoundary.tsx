import React from 'react';
import { trackError } from '../services/telemetry';

type ErrorFallback =
  | React.ReactNode
  | ((error: Error, errorInfo: React.ErrorInfo | null, reset: () => void) => React.ReactNode);

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: ErrorFallback;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  componentName?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  fallbackFailed: boolean;
  resetKey: number;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    error: null,
    errorInfo: null,
    fallbackFailed: false,
    resetKey: 0,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    try {
      console.error('[ErrorBoundary] Render error caught', error, errorInfo);
      trackError(error, this.props.componentName || 'ErrorBoundary', ['react-error-boundary']);
      this.props.onError?.(error, errorInfo);
      this.setState({ errorInfo });
    } catch (boundaryError) {
      console.error('[ErrorBoundary] Error while reporting render error', boundaryError);
    }
  }

  reset = (): void => {
    this.setState((state) => ({
      error: null,
      errorInfo: null,
      fallbackFailed: false,
      resetKey: state.resetKey + 1,
    }));
  };

  copyErrorDetails = (): void => {
    try {
      const { error, errorInfo } = this.state;
      const details = [
        error?.message,
        error?.stack,
        errorInfo?.componentStack,
      ].filter(Boolean).join('\n\n');

      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(details);
      }
    } catch (copyError) {
      console.error('[ErrorBoundary] Failed to copy error details', copyError);
    }
  };

  renderFallback(): React.ReactNode {
    const { error, errorInfo } = this.state;
    if (!error) return null;

    try {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback(error, errorInfo, this.reset);
      }
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <section style={styles.container} role="alert" aria-live="assertive">
          <div style={styles.panel}>
            <h2 style={styles.title}>Something went wrong</h2>
            <p style={styles.message}>{error.message}</p>
            <pre style={styles.details}>{errorInfo?.componentStack || error.stack}</pre>
            <div style={styles.actions}>
              <button type="button" style={styles.primaryButton} onClick={this.reset}>
                Try Again
              </button>
              <button type="button" style={styles.secondaryButton} onClick={this.copyErrorDetails}>
                Copy Error Details
              </button>
            </div>
          </div>
        </section>
      );
    } catch (fallbackError) {
      console.error('[ErrorBoundary] Fallback UI failed', fallbackError);
      this.setState({ fallbackFailed: true });
      return <div style={styles.minimal}>Something went very wrong.</div>;
    }
  }

  render(): React.ReactNode {
    if (this.state.fallbackFailed) {
      return <div style={styles.minimal}>Something went very wrong.</div>;
    }

    if (this.state.error) {
      return this.renderFallback();
    }

    return <React.Fragment key={this.state.resetKey}>{this.props.children}</React.Fragment>;
  }
}

export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  componentName: string,
): React.FC<P> {
  const WrappedComponent: React.FC<P> = (props) => (
    <ErrorBoundary componentName={componentName}>
      <Component {...props} />
    </ErrorBoundary>
  );

  WrappedComponent.displayName = `withErrorBoundary(${componentName})`;
  return WrappedComponent;
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '320px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
  },
  panel: {
    width: 'min(680px, 100%)',
    border: '1px solid #475569',
    borderRadius: 8,
    background: '#1e293b',
    padding: 24,
    boxShadow: '0 18px 48px rgba(0, 0, 0, 0.28)',
  },
  title: {
    margin: '0 0 8px',
    color: '#f8fafc',
  },
  message: {
    margin: '0 0 16px',
    color: '#cbd5e1',
  },
  details: {
    maxHeight: 180,
    margin: '0 0 16px',
    overflow: 'auto',
    whiteSpace: 'pre-wrap',
    color: '#e2e8f0',
  },
  actions: {
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap',
  },
  primaryButton: {
    border: 0,
    borderRadius: 6,
    background: '#3b82f6',
    color: '#ffffff',
    cursor: 'pointer',
    fontWeight: 600,
    padding: '10px 14px',
  },
  secondaryButton: {
    border: '1px solid #475569',
    borderRadius: 6,
    background: '#0f172a',
    color: '#f8fafc',
    cursor: 'pointer',
    fontWeight: 600,
    padding: '10px 14px',
  },
  minimal: {
    padding: 24,
    color: '#f8fafc',
  },
};
