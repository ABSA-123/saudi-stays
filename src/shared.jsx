import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(!supabase)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const user = session?.user ?? null
  return (
    <AuthContext.Provider value={{ user, ready, isAdmin: user?.app_metadata?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}

export function useResource(load) {
  const [resource, setResource] = useState({ data: null, loading: true, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setResource({ data: null, loading: true, error: null })
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResource({ data, loading: false, error: null })
      },
      (error) => {
        if (!controller.signal.aborted) setResource({ data: null, loading: false, error })
      },
    )
    return () => controller.abort()
  }, [load, attempt])

  return { ...resource, retry: () => setAttempt((value) => value + 1) }
}
