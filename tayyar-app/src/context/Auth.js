import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { getToken, setToken as persistToken } from '../utils/secureToken'
import {
  getJwtExpiryTime,
  isJwtTokenExpired
} from '../utils/decode-jwt'
import {
  invalidateUserSession,
  subscribeToSessionInvalidation
} from '../utils/session'
import { useAppMode } from '../mode/AppModeContext'

const MAX_TIMEOUT_MS = 2147483647
const AuthContext = React.createContext()

export const AuthProvider = ({ children }) => {
  const { mode } = useAppMode()
  const [token, setToken] = useState(null)

  const setTokenAsync = useCallback(
    async(nextToken) => {
      await persistToken(nextToken, mode)
      setToken(nextToken || null)
    },
    [mode]
  )

  useEffect(() => {
    let isSubscribed = true
    ;(async() => {
      try {
        setToken(null)
        const storedToken = await getToken(mode)

        if (!storedToken) {
          if (isSubscribed) setToken(null)
          return
        }

        if (isJwtTokenExpired(storedToken)) {
          await invalidateUserSession({ reason: 'token_expired', mode })
          if (isSubscribed) setToken(null)
          return
        }

        if (isSubscribed) setToken(storedToken)
      } catch (error) {
        if (__DEV__) {
          console.warn('Unable to initialize auth token:', error?.message)
        }
        if (isSubscribed) setToken(null)
      }
    })()

    return () => {
      isSubscribed = false
    }
  }, [mode])

  useEffect(() => {
    const unsubscribe = subscribeToSessionInvalidation((payload) => {
      if (payload?.mode && payload.mode !== mode) return
      setToken(null)
    })

    return unsubscribe
  }, [mode])

  useEffect(() => {
    if (!token) return undefined

    const expiryTime = getJwtExpiryTime(token)
    if (!expiryTime) {
      invalidateUserSession({ reason: 'invalid_token', mode }).catch(() => {})
      return undefined
    }

    let timeoutId = null
    let cancelled = false

    const scheduleExpiry = () => {
      if (cancelled) return
      const remainingMs = expiryTime - Date.now()
      if (remainingMs <= 0) {
        invalidateUserSession({ reason: 'token_expired', mode }).catch(() => {})
        return
      }
      const delayMs = Math.min(remainingMs, MAX_TIMEOUT_MS)
      timeoutId = setTimeout(scheduleExpiry, delayMs)
    }

    scheduleExpiry()

    return () => {
      cancelled = true
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [mode, token])

  const contextValue = useMemo(
    () => ({ token, setToken, setTokenAsync }),
    [token, setTokenAsync]
  )

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  )
}

export const AuthConsumer = AuthContext.Consumer
export default AuthContext
