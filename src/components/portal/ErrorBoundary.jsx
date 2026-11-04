import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    // Do not log PII, tokens, or raw error payloads.
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto max-w-[520px] px-5 py-16 text-center">
        <h1 className="text-[22px] font-semibold tracking-[-0.03em] text-[#073D2D]">Something went wrong</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-[#68736C]">
          Reload this page. If the problem continues, sign in again. No loan decision was made from this
          screen error.
        </p>
        <button
          type="button"
          className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white"
          onClick={() => {
            this.setState({ failed: false })
            window.location.reload()
          }}
        >
          Reload
        </button>
      </div>
    )
  }
}
