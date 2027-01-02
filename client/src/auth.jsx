import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { api, getToken, setToken } from './api'

const AuthContext = createContext(null)

// Only clear token on actual auth failures (401/403), not network errors
async function validateToken() {
  try {
    const { user } = await api.me()
    return { user, valid: true }
  } catch (e) {
    if (e.status === 401 || e.status === 403) return { valid: false }
    // Network error or 5xx - keep token, don't logout
    return { valid: 'unknown' }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const refreshTimer = useRef(null)

  useEffect(() => {
    let active = true
    async function boot() {
      if (!getToken()) { setLoading(false); return }
      const { user, valid } = await validateToken()
      if (active) {
        if (valid === true) setUser(user)
        else if (valid === false) setToken(null)
        // if 'unknown' (network error), keep existing token, don't logout
        setLoading(false)
      }
    }
    boot()

    // Periodic validation to keep session alive (every 10 min)
    refreshTimer.current = setInterval(async () => {
      if (!getToken()) return
      const { user, valid } = await validateToken()
      if (valid === true) setUser(user)
      else if (valid === false) { setToken(null); setUser(null) }
    }, 10 * 60 * 1000)

    return () => {
      active = false
      if (refreshTimer.current) clearInterval(refreshTimer.current)
    }
  }, [])

  const login = useCallback(async (payload) => {
    const { token, user } = await api.login(payload)
    setToken(token)
    setUser(user)
    return user
  }, [])

  const register = useCallback(async (payload) => {
    const { token, user } = await api.register(payload)
    setToken(token)
    setUser(user)
    return user
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const updateProfile = useCallback(async (payload) => {
    const { user } = await api.updateMe(payload)
    setUser(user)
    return user
  }, [])

  const isStaff = user && (user.role === 'admin' || user.role === 'moderator')

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile, isStaff }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
