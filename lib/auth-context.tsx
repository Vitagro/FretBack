"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { getCurrentUser, setCurrentUser, clearCurrentUser } from "./store"
import type { Profile } from "./types"

interface AuthContextType {
  user: Profile | null
  login: (profile: Profile) => void
  logout: () => void
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    setUser(getCurrentUser())
    setIsLoading(false)
  }, [])

  const login = (profile: Profile) => {
    setUser(profile)
    setCurrentUser(profile)
  }

  const logout = () => {
    setUser(null)
    clearCurrentUser()
  }

  return <AuthContext.Provider value={{ user, login, logout, isLoading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider")
  return context
}
