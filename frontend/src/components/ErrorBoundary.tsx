import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { failed: boolean };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };
  static getDerivedStateFromError(): State { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // Report only a coarse signal until a monitoring provider is configured.
    console.error('Unexpected page error', error.name, info.componentStack?.split('\n')[1]);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="main-not-found" role="alert"><p className="eyebrow">Please try again</p><h1>Something went wrong.</h1><p>We couldn’t display this page right now.</p><div className="error-actions"><a className="button" href="/">Return Home</a><button type="button" onClick={() => { this.setState({ failed: false }); window.location.reload(); }}>Try Again</button></div></main>;
  }
}
