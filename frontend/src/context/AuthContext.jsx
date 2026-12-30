// =====================================================================
// BankSafe AI — AUTH CONTEXT (State Management)
// ---------------------------------------------------------------------
// This file provides the global authentication state for the app.
// ---------------------------------------------------------------------
// IMPORTANT: Frontend role checks are UI helpers only — they are NOT
// real authorization controls. The backend must always verify:
//   • user ownership of the account
//   • user role permissions
//   • transaction ownership
//   • request legitimacy
// 
// Frontend-only checks prevent accidental misuse but CANNOT replace
// server-side enforcement. All API calls must be validated by the
// backend service layer.
//
// =====================================================================

import { createContext, useContext, useState, useEffect } from 'react'

/* ---------------------------------------------------------------
   Auth Context provides:
   • user: { id, email, name, role, ... } | null
   • isAuthenticated: boolean
   • login: (user, token) => void
   • logout: () => void
   • isLoading: boolean (for initial auth check)
   --------------------------------------------------------------- */

const AuthContext = createContext({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  login: () => {},
  logout: () => {}
})

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  // On mount, check for existing session
  useEffect(() => {
    const raw = localStorage.getItem('banksafe_user')
    const token = localStorage.getItem('banksafe_token')
    if (raw && token) {
      try {
        const parsed = JSON.parse(raw)
        setUser(parsed)
        setIsAuthenticated(true)
      } catch (e) {
        // Clear corrupted session
        localStorage.removeItem('banksafe_user')
        localStorage.removeItem('banksafe_token')
      }
    }
    setIsLoading(false)
  }, [])

  const login = (userData, token) => {
    setUser(userData)
    setIsAuthenticated(true)
    localStorage.setItem('banksafe_user', JSON.stringify(userData))
    localStorage.setItem('banksafe_token', token)
  }

  const logout = () => {
    setUser(null)
    setIsAuthenticated(false)
    localStorage.removeItem('banksafe_token')
    localStorage.removeItem('banksafe_user')
  }

  const value = {
    user,
    isAuthenticated,
    isLoading,
    login,
    logout
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)