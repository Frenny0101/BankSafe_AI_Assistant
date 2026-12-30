// =====================================================================
// BankSafe AI — AUTH CONTEXT (Connected to Express HttpOnly Cookie Auth)
// ---------------------------------------------------------------------
// Session state is restored from GET /api/auth/me (HttpOnly cookie) so
// JWTs are never stored in localStorage.
//
// SECURITY NOTE:
// Frontend role checks (`user.role`) are UI helpers ONLY — the Express
// backend always re-checks the database role on every protected call.
// =====================================================================

import { createContext, useContext, useEffect, useState } from 'react'
import { authApi } from '../api'

const AuthContext = createContext({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  login: () => {},
  logout: async () => {}
})

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  // On mount, ask the backend who is signed in using the HttpOnly cookie.
  useEffect(() => {
    let active = true
    authApi
      .me()
      .then(({ user: currentUser }) => {
        if (!active) return
        setUser(currentUser)
        setIsAuthenticated(true)
      })
      .catch(() => {
        if (!active) return
        setUser(null)
        setIsAuthenticated(false)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const login = (userData) => {
    setUser(userData)
    setIsAuthenticated(true)
  }

  const logout = async () => {
    try {
      await authApi.logout()
    } catch {
      // Clear local UI state even if the session was already expired.
    } finally {
      setUser(null)
      setIsAuthenticated(false)
    }
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
