"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { mockOfficers, type Officer } from "@/lib/mock-data"
import { getStorageData, setStorageData, STORAGE_KEYS } from "@/lib/storage"

interface AuthContextType {
  user: Officer | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (id: string, password: string) => { success: boolean; message: string }
  logout: () => void
  updateUser: (updates: Partial<Pick<Officer, "name" | "id" | "email" | "password">>) => { success: boolean; message: string }
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  login: () => ({ success: false, message: "" }),
  logout: () => {},
  updateUser: () => ({ success: false, message: "" }),
})

const AUTH_STORAGE_KEY = "policia_rp_auth"

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Officer | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Helper to get the officers list from localStorage (with mock fallback)
  const getOfficers = (): Officer[] => {
    return getStorageData<Officer[]>(STORAGE_KEYS.OFFICERS, mockOfficers)
  }

  useEffect(() => {
    // Initialize officers in localStorage if not present
    const stored = localStorage.getItem(STORAGE_KEYS.OFFICERS)
    if (!stored) {
      setStorageData(STORAGE_KEYS.OFFICERS, mockOfficers)
    }

    try {
      const saved = sessionStorage.getItem(AUTH_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        const storedUser = parsed.userData as Officer | undefined
        if (storedUser) {
          // Re-fetch the latest version from localStorage to get updated rank/corp etc
          const officers = getOfficers()
          const fresh = officers.find((o) => o.id === storedUser.id)
          setUser(fresh && fresh.role !== "pending" ? fresh : storedUser)
        }
      }
    } catch {
      // ignore
    }
    setIsLoading(false)
  }, [])

  const login = (id: string, password: string) => {
    const officers = getOfficers()
    const officer = officers.find((o) => o.id === id)
    if (!officer) {
      return { success: false, message: "ID policial nao encontrado." }
    }
    if (officer.role === "pending") {
      return { success: false, message: "Cadastro ainda pendente de aprovacao." }
    }
    if (officer.password !== password) {
      return { success: false, message: "Senha incorreta." }
    }
    setUser(officer)
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ id: officer.id, userData: officer }))
    return { success: true, message: `Bem-vindo, ${officer.rank} ${officer.name}!` }
  }

  const logout = () => {
    setUser(null)
    sessionStorage.removeItem(AUTH_STORAGE_KEY)
  }

  const updateUser = (updates: Partial<Pick<Officer, "name" | "id" | "email" | "password">>) => {
    if (!user) return { success: false, message: "Nao autenticado." }

    const officers = getOfficers()

    // Check if new ID conflicts with another officer
    if (updates.id && updates.id !== user.id) {
      const existing = officers.find((o) => o.id === updates.id && o.id !== user.id)
      if (existing) {
        return { success: false, message: "Este ID ja esta em uso por outro policial." }
      }
    }

    const updatedUser = { ...user, ...updates }
    setUser(updatedUser)
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ id: updatedUser.id, userData: updatedUser }))

    // Also persist the change in the officers list
    const oldId = user.id
    const updatedOfficers = officers.map((o) => (o.id === oldId ? { ...o, ...updates } : o))
    setStorageData(STORAGE_KEYS.OFFICERS, updatedOfficers)

    return { success: true, message: "Dados atualizados com sucesso!" }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
