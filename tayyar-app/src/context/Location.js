import React, { createContext, useState, useEffect, useMemo, useContext, useRef } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import gql from 'graphql-tag'
import { useQuery } from '@apollo/client'
import { getZones } from '../apollo/queries'
import NetInfo from '@react-native-community/netinfo'
import ConfigurationContext from './Configuration'
import { buildDemoLocationFromZone, calculateZoneCentroid } from '../utils/demoLocation'
import { useAppMode } from '../mode/AppModeContext'
import { APP_MODES } from '../mode/constants'
import {
  getModeItem,
  removeModeItem,
  setModeItem
} from '../mode/storage'

const GET_ZONES = gql`
  ${getZones}
`
export const LocationContext = createContext()

const safeParseJson = (value) => {
  if (!value || typeof value !== 'string') return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

export const LocationProvider = ({ children }) => {
  const configuration = useContext(ConfigurationContext)
  const { mode } = useAppMode()
  const [location, setLocation] = useState(null)
  const [isLocationLoaded, setIsLocationLoaded] = useState(false)
  const [cities, setCities] = useState([])
  const [permissionState, setPermissionState] = useState(null)
  const [isConnected, setIsConnected] = useState(false)
  const wasOfflineRef = useRef(false)
  const {
    loading: zonesLoading,
    error,
    data,
    refetch
  } = useQuery(GET_ZONES)
  const enableCustomerDemoMode = !!configuration?.enableCustomerDemoMode
  const customerDemoZoneId = configuration?.customerDemoZoneId
  const isConfigurationLoaded = configuration?.isConfigurationLoaded

  const sanitizeLocationForStorage = (value) => {
    if (!value) return value

    const latitude = Number(value.latitude)
    const longitude = Number(value.longitude)

    return {
      ...value,
      latitude: Number.isFinite(latitude) ? Number(latitude.toFixed(4)) : value.latitude,
      longitude: Number.isFinite(longitude) ? Number(longitude.toFixed(4)) : value.longitude
    }
  }

  useEffect(() => {
    if (!location) return

    const saveLocation = async() => {
      try {
        await setModeItem(
          'location',
          JSON.stringify(sanitizeLocationForStorage(location)),
          mode
        )
      } catch (err) {
        console.warn('Unable to save location:', err?.message)
      }
    }

    saveLocation()
  }, [location, mode])

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state?.isConnected)
      if (!connected) {
        wasOfflineRef.current = true
      }
      setIsConnected(connected)
    })

    return () => unsubscribe()
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadInitialLocation = async() => {
      if (!isConfigurationLoaded) return
      if (enableCustomerDemoMode && zonesLoading) return

      try {
        let locationStr = await getModeItem('location', mode)

        // `location` was shared by older builds. It originated in the
        // multivendor app, so migrate it once and keep future selections
        // isolated per backend.
        if (!locationStr && mode === APP_MODES.MULTI) {
          const legacyLocation = await AsyncStorage.getItem('location')
          if (legacyLocation) {
            locationStr = legacyLocation
            await setModeItem('location', legacyLocation, APP_MODES.MULTI)
            await AsyncStorage.removeItem('location')
          }
        }

        const storedLocation = safeParseJson(locationStr)

        if (enableCustomerDemoMode) {
          const demoZone = data?.zones?.find((zone) => zone?._id === customerDemoZoneId)
          const demoLocation = buildDemoLocationFromZone(demoZone)

          if (demoLocation) {
            if (isMounted) setLocation(demoLocation)
            return
          }
        }

        if (storedLocation?.isDemoDefaultLocation && !enableCustomerDemoMode) {
          await removeModeItem('location', mode)
          if (isMounted) setLocation(null)
          return
        }

        if (isMounted) {
          setLocation(storedLocation || null)
        }
      } catch (err) {
        console.warn('Unable to load initial location:', err?.message)
      } finally {
        if (isMounted) setIsLocationLoaded(true)
      }
    }

    loadInitialLocation()

    return () => {
      isMounted = false
    }
  }, [isConfigurationLoaded, enableCustomerDemoMode, zonesLoading, data?.zones, customerDemoZoneId, mode])

  // show zones as cities
  useEffect(() => {
    if (!zonesLoading && !error && data) {
      const fetchedZones = data.zones || []

      // Calculate centroids for each zone
      const centroids = fetchedZones
        .filter((zone) => zone?.location?.coordinates)
        .map((zone) => {
          const centroid = calculateZoneCentroid(zone.location.coordinates)
          return {
            id: zone._id,
            name: zone.title,
            latitude: centroid?.latitude,
            longitude: centroid?.longitude,
            location: zone.location
          }
        })

      setCities(centroids)
    }
  }, [zonesLoading, error, data])

  useEffect(() => {
    if (isConnected && wasOfflineRef.current) {
      wasOfflineRef.current = false
      refetch().catch(() => {})
    }
  }, [isConnected, refetch])

  const locationContextValue = useMemo(() => ({
    location,
    setLocation,
    isLocationLoaded,
    cities,
    loading: zonesLoading,
    isConnected,
    permissionState,
    setPermissionState
  }), [location, isLocationLoaded, cities, zonesLoading, isConnected, permissionState])

  return (
    <LocationContext.Provider value={locationContextValue}>
      {children}
    </LocationContext.Provider>
  )
}
