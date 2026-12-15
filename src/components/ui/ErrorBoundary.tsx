import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ onError: (reason: string) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) {
    console.error('[DreamDimension] render error, switching to fallback', error)
    this.props.onError('error')
  }
  render() { return this.state.failed ? null : this.props.children }
}
