import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client'
import { METRICS_GENERAL } from '../apollo/publicAccess'
import {
  savePublicToken,
  getOrCreateNonce,
  isTokenExpired,
  getPublicToken,
  getTokenExpiry
} from '../utils/publicAccessToken'
import { Platform } from 'react-native'

// Multi-vendor and single-vendor are different backends with different public
// tokens, so in-flight refreshes and refresh timers are tracked per GraphQL URL.
const tokenRefreshPromises = new Map()
const refreshTimers = new Map()
const TOKEN_FETCH_TIMEOUT_MS = 10000
const MAX_TIMEOUT_MS = 2147483647

// Proactively refresh the public (bop-auth / MetricsGeneral) token this many ms
// before it actually expires, and keep a background timer running so the token
// is always fresh.
const EXPIRY_BUFFER_MS = 30000

const clearRefreshTimer = (graphqlUrl) => {
  const timer = refreshTimers.get(graphqlUrl)
  if (timer) clearTimeout(timer)
  refreshTimers.delete(graphqlUrl)
}

const scheduleNextRefresh = (graphqlUrl, expiryValue) => {
  clearRefreshTimer(graphqlUrl)

  if (!expiryValue) return

  const expiryMs = new Date(expiryValue).getTime()
  if (!expiryMs || Number.isNaN(expiryMs)) return

  // Fire at least 1s from now and clamp to 32-bit max timeout.
  const delay = Math.min(
    Math.max(expiryMs - Date.now() - EXPIRY_BUFFER_MS, 1000),
    MAX_TIMEOUT_MS
  )

  refreshTimers.set(
    graphqlUrl,
    setTimeout(() => {
      refreshTimers.delete(graphqlUrl)
      fetchPublicAccessToken(graphqlUrl).catch(() => {})
    }, delay)
  )
}

export const fetchPublicAccessToken = async(graphqlUrl) => {
  if (!graphqlUrl) {
    throw new Error('GraphQL URL is required to fetch public access token')
  }

  const inFlight = tokenRefreshPromises.get(graphqlUrl)
  if (inFlight) {
    return inFlight
  }

  const refreshPromise = (async() => {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null
    const timer = controller
      ? setTimeout(() => controller.abort(), TOKEN_FETCH_TIMEOUT_MS)
      : null
    let client = null

    try {
      const nonce = await getOrCreateNonce(graphqlUrl)

      client = new ApolloClient({
        link: createHttpLink({
          uri: graphqlUrl,
          headers: {
            'user-agent': `TayyarApp/${Platform.OS}`,
            'accept-language': 'en-US',
            'x-platform': Platform.OS,
            nonce
          }
        }),
        cache: new InMemoryCache()
      })

      const { data } = await client.mutate({
        mutation: METRICS_GENERAL,
        context: controller
          ? { fetchOptions: { signal: controller.signal } }
          : undefined
      })

      const token = data?.metricsGeneral?.experience
      const expiry = data?.metricsGeneral?.hehe
      if (!token) {
        throw new Error('Missing public access token in response')
      }

      await savePublicToken(token, expiry, graphqlUrl)

      // Keep the token fresh proactively instead of waiting for the next
      // request to discover it has expired.
      scheduleNextRefresh(graphqlUrl, expiry)

      return token
    } catch (error) {
      // eslint-disable-next-line no-undef
      if (__DEV__) {
        console.warn('Failed to fetch public access token:', error?.message ?? error)
      }
      throw error
    } finally {
      if (timer) clearTimeout(timer)
      client?.stop?.()
      tokenRefreshPromises.delete(graphqlUrl)
    }
  })()

  tokenRefreshPromises.set(graphqlUrl, refreshPromise)
  return refreshPromise
}

export const getValidPublicToken = async(graphqlUrl) => {
  const expired = await isTokenExpired(graphqlUrl)

  if (expired) {
    return await fetchPublicAccessToken(graphqlUrl)
  }

  return await getPublicToken(graphqlUrl)
}

// Call once on app start so the public token is fetched/refreshed up front and
// the background refresh timer starts, rather than refreshing only on demand.
export const initializePublicAccessToken = async(graphqlUrl) => {
  try {
    const expired = await isTokenExpired(graphqlUrl)

    if (expired) {
      await fetchPublicAccessToken(graphqlUrl)
    } else {
      const expiry = await getTokenExpiry(graphqlUrl)
      scheduleNextRefresh(graphqlUrl, expiry)
    }
  } catch (error) {
    console.warn(
      'Public access token initialization failed:',
      error?.message ?? error
    )
  }
}

// Stops the background refresh for one backend, or for all when no URL is given.
export const stopPublicAccessTokenRefresh = (graphqlUrl) => {
  if (graphqlUrl) {
    clearRefreshTimer(graphqlUrl)
    return
  }
  refreshTimers.forEach((timer) => clearTimeout(timer))
  refreshTimers.clear()
}
