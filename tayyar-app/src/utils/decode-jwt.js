import { jwtDecode } from 'jwt-decode'

export const decodeJwtToken = (token) => {
  if (!token || typeof token !== 'string') return null
  try {
    return jwtDecode(token)
  } catch (error) {
    // eslint-disable-next-line no-undef
    if (__DEV__) {
      console.warn('Invalid JWT token:', error?.message ?? error)
    }
    return null
  }
}

export const getJwtExpiryTime = (token) => {
  const decodedToken = decodeJwtToken(token)
  if (typeof decodedToken?.exp !== 'number' || !Number.isFinite(decodedToken.exp)) {
    return null
  }

  return decodedToken.exp * 1000
}

export const isJwtTokenExpired = (token) => {
  const expiryTime = getJwtExpiryTime(token)
  if (!expiryTime) return true

  return expiryTime <= Date.now()
}
