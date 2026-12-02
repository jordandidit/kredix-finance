import { useEffect, useState } from 'react'
import { listBanks } from '../services/lendingService'
import { bankOptionsFromApi } from '../utils/bankOptions'

/** Bank list from the server. `retry` reloads it after a failure. */
export function useBankOptions() {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ status: 'loading', options: [] })

  useEffect(() => {
    let cancelled = false
    listBanks()
      .then((payload) => {
        const options = bankOptionsFromApi(payload)
        if (!cancelled) setState({ status: options.length ? 'ready' : 'error', options })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error', options: [] })
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = () => {
    setState({ status: 'loading', options: [] })
    setAttempt((current) => current + 1)
  }

  return { ...state, retry }
}
