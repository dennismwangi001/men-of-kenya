import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api, getToken, setToken } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function boot() {
      if (!getToken()) { setLoading(false); return }
      try {
        const { user } = await api.me()
        if (active) setUser(user)
      } catch {
        setToken(null)
      } finally {
        if (active) setLoading(false)
      }
    }
    boot()
    return () => { active = false }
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
