import { useCallback, useEffect, useState } from 'react'
import * as Localization from 'expo-localization'
import countryCallingCodes from '../screens/PhoneNumber/countryCodes'

const DEFAULT_COUNTRY_CODE = 'EG'
const DEFAULT_CALLING_CODE = '20'

function resolveRegionCode(code) {
  const normalized = typeof code === 'string' ? code.trim().toUpperCase() : ''
  return normalized && countryCallingCodes[normalized] ? normalized : DEFAULT_COUNTRY_CODE
}

function getDeviceRegionCode() {
  try {
    const locales =
      typeof Localization.getLocales === 'function'
        ? Localization.getLocales()
        : []
    return resolveRegionCode(locales?.[0]?.regionCode || Localization.region)
  } catch {
    return DEFAULT_COUNTRY_CODE
  }
}

function buildCountryFromRegion(code) {
  const normalizedCode = resolveRegionCode(code)
  const callingCode = countryCallingCodes[normalizedCode] || DEFAULT_CALLING_CODE
  return {
    callingCode: [callingCode.toString()],
    cca2: normalizedCode,
    currency: [],
    flag: 'flag-' + normalizedCode.toLowerCase(),
    name: normalizedCode,
    region: '',
    subregion: ''
  }
}

// SEC-008: Country is derived on-device from the locale/region — no network
// request is made and no IP is collected. The hook API is unchanged for callers.
export const useCountryFromIP = () => {
  const [currentCountry, setCurrentCountry] = useState(() => getDeviceRegionCode())
  const [country, setCountry] = useState(() => buildCountryFromRegion(currentCountry))
  // Kept for backwards compatibility with consumers; no IP is ever collected.
  const [ipAddress] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [trigger, setTrigger] = useState(0)

  const detectCountry = useCallback(() => {
    setIsLoading(true)
    setError(null)
    try {
      const code = getDeviceRegionCode()
      setCurrentCountry(code)
      setCountry(buildCountryFromRegion(code))
    } catch (err) {
      if (__DEV__) console.warn('Error determining country from device locale:', err)
      setError('Failed to determine country from device locale.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (trigger === 0) return
    detectCountry()
  }, [trigger, detectCountry])

  const refetch = useCallback(() => {
    setTrigger((prev) => prev + 1)
  }, [])

  return {
    country,
    currentCountry,
    setCurrentCountry,
    ipAddress,
    isLoading,
    error,
    refetch,
    setCountry
  }
}
