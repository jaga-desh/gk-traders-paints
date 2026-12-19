import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { request } from '../services/api'

const Business = createContext(null)
export const useBusiness = () => useContext(Business)

export function BusinessProvider({ children }) {
  const [state, setState] = useState({ business: {}, status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const reload = useCallback(() => setAttempt(value => value + 1), [])
  useEffect(() => {
    const controller = new AbortController()
    setState(previous => ({ ...previous, status: 'loading' }))
    request('/settings', { signal: controller.signal })
      .then(data => setState({ ...data, status: 'ready' }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ business: {}, status: 'error', directory: 'reference' })
      })
    return () => controller.abort()
  }, [attempt])
  return <Business.Provider value={{ ...state, reload }}>{children}</Business.Provider>
}
