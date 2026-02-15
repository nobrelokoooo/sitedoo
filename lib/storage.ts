"use client"

import { useState, useEffect, useCallback, useRef } from "react"

// ==================== STORAGE KEYS ====================
export const STORAGE_KEYS = {
  OFFICERS: "policia_rp_officers",
  BOS: "policia_rp_bos",
  SEIZURES: "policia_rp_seizures",
  CRIMINALS: "policia_rp_criminals",
  ACTIVITY_LOG: "policia_rp_activity_log",
  CORP_CONFIGS: "policia_rp_corp_configs",
} as const

// ==================== CORE FUNCTIONS ====================
export function getStorageData<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue
  try {
    const stored = localStorage.getItem(key)
    if (stored) {
      return JSON.parse(stored) as T
    }
  } catch {
    // ignore parse errors
  }
  return defaultValue
}

export function setStorageData<T>(key: string, data: T): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // ignore quota errors
  }
}

// ==================== HOOK ====================
/**
 * Like useState but persists to localStorage.
 * On first load, reads from localStorage (or uses defaultValue if empty).
 * Every setter call writes to both state and localStorage.
 * Listens to a custom "storage-sync" event so multiple components
 * sharing the same key stay in sync.
 */
export function usePersistedState<T>(
  key: string,
  defaultValue: T
): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => getStorageData(key, defaultValue))
  const keyRef = useRef(key)
  keyRef.current = key

  // Sync across components that use the same key
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail?.key === keyRef.current) {
        setState(detail.value)
      }
    }
    window.addEventListener("storage-sync", handler)
    return () => window.removeEventListener("storage-sync", handler)
  }, [])

  const setPersistedState = useCallback(
    (value: T | ((prev: T) => T)) => {
      setState((prev) => {
        const next = typeof value === "function" ? (value as (prev: T) => T)(prev) : value
        setStorageData(keyRef.current, next)
        // Dispatch custom event for cross-component sync
        window.dispatchEvent(
          new CustomEvent("storage-sync", { detail: { key: keyRef.current, value: next } })
        )
        return next
      })
    },
    []
  )

  return [state, setPersistedState]
}
