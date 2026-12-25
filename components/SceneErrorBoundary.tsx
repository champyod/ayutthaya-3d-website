'use client'

import { Component, type ReactNode } from 'react'
import { recordSceneError } from '../lib/sceneProbe'

type Props = {
  children: ReactNode
  fallback: ReactNode
  onError?: () => void
}

type State = { failed: boolean }

export class SceneErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown): void {
    recordSceneError(error)
    this.props.onError?.()
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
