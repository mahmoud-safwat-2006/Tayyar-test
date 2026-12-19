import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { View, TouchableOpacity, Linking, Platform, StatusBar, ActivityIndicator, Text, StyleSheet, Alert } from 'react-native'
import { useLocation } from '../../ui/hooks'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import styles from './styles'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import analytics from '../../utils/analytics'
import { useTranslation } from 'react-i18next'
import MapView, { PROVIDER_DEFAULT, Polygon, Marker } from 'react-native-maps'
import { customMapStyle } from '../../utils/customMapStyles'
import ModalDropdown from '../../components/Picker/ModalDropdown'
import { LocationContext } from '../../context/Location'
import markerIcon from '../../../assets/Group1000003768.png'
import CustomMarkerWithLabel from '../../assets/SVG/imageComponents/CustomMarkerWithLabel'
import useGeocoding from '../../ui/hooks/useGeocoding'
import Spinner from '../../components/Spinner/Spinner'
import ForceUpdate from '../../components/Update/ForceUpdate'
import { checkLocationInCities } from '../../utils/locationUtil'

import useNetworkStatus from '../../utils/useNetworkStatus'
import ErrorView from '../../components/ErrorView/ErrorView'
import useWatchLocation from '../../ui/hooks/useWatchLocation'
import ConfigurationContext from '../../context/Configuration'

const INITIAL_REGION = {
  latitude: 31.0409,
  longitude: 31.3785,
  latitudeDelta: 4,
  longitudeDelta: 4
}

const isValidCoord = (value) =>
  value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))

export default function CurrentLocation() {
  const Analytics = analytics()
  const { permission, onRequestPermission } = useWatchLocation()
  const { t, i18n } = useTranslation()
  const [loading, setLoading] = useState(false)
  const [isCheckingZone, setIsCheckingZone] = useState(false)
  const navigation = useNavigation()
  const themeContext = useContext(ThemeContext)
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }
  const { getCurrentLocation, getLocationPermission } = useLocation()
  const [citiesModalVisible, setCitiesModalVisible] = useState(false)
  const [currentLocation, setCurrentLocation] = useState(null)
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const navTimerRef = useRef(null)

  const { getAddress } = useGeocoding()
  const configuration = useContext(ConfigurationContext)
  const enableCustomerDemoMode = Boolean(configuration?.enableCustomerDemoMode)

  const { cities, location, setLocation, isLocationLoaded, permissionState, setPermissionState } = useContext(LocationContext)

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current)
    }
  }, [])

  const validCities = useMemo(() => {
    if (!Array.isArray(cities)) return []
    return cities.filter((city) => isValidCoord(city?.latitude) && isValidCoord(city?.longitude))
  }, [cities])

  const checkLocationPermission = async() => {
    setLoading(true)
    try {
      const { status, canAskAgain } = await getLocationPermission()

      if (status === 'blocked') {
        Alert.alert(
          t('locationPermissionBlockedTitle', { defaultValue: 'Location Permission Blocked' }),
          t('locationPermissionBlockedMessage', {
            defaultValue: 'Please enable location services in your device settings.'
          }),
          [
            { text: t('cancel', { defaultValue: 'Cancel' }), style: 'cancel' },
            { text: t('openSettings', { defaultValue: 'Open Settings' }), onPress: () => Linking.openSettings() }
          ]
        )
      } else if (status !== 'granted' && status !== 'denied' && !canAskAgain) {
        FlashMessage({
          message: t('locationPermissionMessage'),
          onPress: async() => {
            await Linking.openSettings()
          }
        })
      }
    } catch (err) {
      if (__DEV__) console.warn('[CurrentLocation] permission check error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleMarkerPress = async(coordinates) => {
    const lat = Number(coordinates?.latitude)
    const lng = Number(coordinates?.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

    setCitiesModalVisible(false)
    setIsCheckingZone(true)
    try {
      const response = await getAddress(lat, lng)
      setLocation({
        label: 'Location',
        deliveryAddress: response?.formattedAddress || '',
        latitude: lat,
        longitude: lng,
        city: response?.city || ''
      })
      if (navTimerRef.current) clearTimeout(navTimerRef.current)
      navTimerRef.current = setTimeout(() => {
        setIsCheckingZone(false)
        navigation.navigate('Main')
      }, 100)
    } catch (err) {
      if (__DEV__) console.warn('[CurrentLocation] handleMarkerPress error:', err)
      setIsCheckingZone(false)
      FlashMessage({ message: t('somethingWentWrong') })
    }
  }

  async function checkCityMatch(newLocation = null) {
    const targetLocation = newLocation || currentLocation
    if (!targetLocation || !validCities.length) return

    setIsCheckingZone(true)
    try {
      const matchingCity = checkLocationInCities(targetLocation, validCities)
      if (matchingCity) {
        const response = await getAddress(targetLocation.latitude, targetLocation.longitude)
        const locationData = {
          label: 'Location',
          deliveryAddress: response?.formattedAddress || '',
          latitude: targetLocation.latitude,
          longitude: targetLocation.longitude,
          city: response?.city || ''
        }

        setLocation(locationData)
        if (navTimerRef.current) clearTimeout(navTimerRef.current)
        navTimerRef.current = setTimeout(() => {
          setIsCheckingZone(false)
          navigation.navigate('Main')
        }, 100)
      } else {
        setIsCheckingZone(false)
      }
    } catch (err) {
      if (__DEV__) console.warn('[CurrentLocation] checkCityMatch error:', err)
      setIsCheckingZone(false)
    }
  }

  async function getCurrentLocationOnStart() {
    if (!permissionState || !isLocationLoaded) return

    if (enableCustomerDemoMode && location?.isDemoDefaultLocation) {
      setLoading(false)
      navigation.navigate('Main')
      return
    }

    if (!permissionState?.granted) {
      setLoading(false)
      return
    }

    if (location) {
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const { error, coords } = await getCurrentLocation()
      if (error || !coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
        return
      }

      setCurrentLocation({
        latitude: coords.latitude,
        longitude: coords.longitude
      })
    } catch (err) {
      if (__DEV__) console.warn('[CurrentLocation] getCurrentLocation error:', err)
    } finally {
      setLoading(false)
    }
  }

  async function onRequestPermissionHandler() {
    try {
      const permissionResponse = await onRequestPermission()
      setPermissionState(permissionResponse)

      if (permissionResponse && !permissionResponse.granted && !permissionResponse.canAskAgain) {
        if (Platform.OS === 'ios') {
          await Linking.openURL('app-settings:')
        } else {
          await Linking.openSettings()
        }
      }
    } catch (err) {
      if (__DEV__) console.warn('[CurrentLocation] permission request error:', err)
    }
  }

  useEffect(() => {
    if (enableCustomerDemoMode && location?.isDemoDefaultLocation) {
      setIsInitialLoading(false)
      return
    }

    async function Track() {
      try {
        await Analytics.track(Analytics.events.NAVIGATE_TO_CURRENTLOCATION)
      } catch (err) {
        if (__DEV__) console.warn('[CurrentLocation] analytics track failed:', err)
      }
    }
    Track()
    checkLocationPermission()
  }, [enableCustomerDemoMode, location?.isDemoDefaultLocation])

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'android') {
        StatusBar.setBackgroundColor(currentTheme.themeBackground)
      }
      StatusBar.setBarStyle(themeContext?.ThemeValue === 'Dark' ? 'light-content' : 'dark-content')
    }, [currentTheme.themeBackground, themeContext?.ThemeValue])
  )

  useEffect(() => {
    getCurrentLocationOnStart()
  }, [permissionState, permission, isLocationLoaded, location, enableCustomerDemoMode])

  useEffect(() => {
    checkCityMatch()
  }, [currentLocation, validCities])

  // Small delay to prevent flashing the permission screen before state resolves
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false)
    }, 1000)

    return () => clearTimeout(timer)
  }, [])

  const { isConnected: connect } = useNetworkStatus()
  if (connect === false) return <ErrorView refetchFunctions={[]} />

  return !currentLocation && !isInitialLoading
    ? (
    <View style={[allowedLocationStyles.container, { backgroundColor: currentTheme.themeBackground }]}>
      <Text style={[allowedLocationStyles.title, { color: currentTheme.newFontcolor }]}>
        {t('enableLocationTitle', { defaultValue: 'Enable Location Services' })}
      </Text>
      <Text style={[allowedLocationStyles.description, { color: currentTheme.fontSecondColor }]}>
        {t('enableLocationDescription', {
          defaultValue: 'We need access to your location to show nearby restaurants and provide accurate delivery services.'
        })}
      </Text>
      <TouchableOpacity
        style={[allowedLocationStyles.button, { backgroundColor: currentTheme.main || '#007BFF' }]}
        onPress={onRequestPermissionHandler}
      >
        <Text style={allowedLocationStyles.buttonText}>
          {t('allowLocationAccess', { defaultValue: 'Allow Location Access' })}
        </Text>
      </TouchableOpacity>
    </View>
      )
    : (
    <View
      style={[
        styles().flex,
        {
          backgroundColor: currentTheme.themeBackground
        }
      ]}
    >
      <View style={[styles().flex, styles(currentTheme).screenBackground]}>
        <View style={styles().mapView}>
          <MapView style={styles().flex} provider={PROVIDER_DEFAULT} customMapStyle={customMapStyle} initialRegion={INITIAL_REGION}>
            {currentLocation && <Marker coordinate={currentLocation} onPress={() => handleMarkerPress(currentLocation)} />}

            {validCities.map((city) => {
              const lat = Number(city.latitude)
              const lng = Number(city.longitude)
              const ring = Array.isArray(city?.location?.coordinates?.[0])
                ? city.location.coordinates[0]
                  .filter((coord) => Array.isArray(coord) && coord.length >= 2 && Number.isFinite(Number(coord[0])) && Number.isFinite(Number(coord[1])))
                  .map((coord) => ({
                    latitude: Number(coord[1]),
                    longitude: Number(coord[0])
                  }))
                : null

              return (
                <React.Fragment key={city?.id || `${city?.name}-${lat}-${lng}`}>
                  <CustomMarkerWithLabel
                    coordinate={{
                      latitude: lat,
                      longitude: lng
                    }}
                    label={city?.name}
                    icon={markerIcon}
                    currentTheme={currentTheme}
                    onPress={() =>
                      handleMarkerPress({
                        latitude: lat,
                        longitude: lng
                      })
                    }
                  />

                  {ring && ring.length > 2 && (
                    <Polygon
                      coordinates={ring}
                      strokeColor={currentTheme.orderComplete}
                      fillColor={currentTheme.radiusFill}
                      strokeWidth={2}
                    />
                  )}
                </React.Fragment>
              )
            })}
          </MapView>
        </View>

        <View style={styles(currentTheme).subContainerImage}>
          {loading && <Spinner spinnerColor={currentTheme.spinnerColor} backColor={currentTheme.themeBackground} />}
          <TextDefault textColor={currentTheme.fontMainColor} center bolder H2 style={styles(currentTheme).welcomeHeading}>
            {t('welcomeScreen')}
          </TextDefault>
          <TextDefault textColor={currentTheme.fontMainColor} bold center style={styles(currentTheme).descriptionEmpty}>
            {t('tayyarUseYourLocationMessage')}
          </TextDefault>

          <TouchableOpacity activeOpacity={0.7} style={styles(currentTheme).linkButton} onPress={() => setCitiesModalVisible(true)}>
            <TextDefault textColor={currentTheme.fontMainColor} H5 center>
              {t('exploreTayyarCities', { defaultValue: t('exploreYallaCities') })}
            </TextDefault>
          </TouchableOpacity>
        </View>
      </View>

      {isCheckingZone && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999
          }}
        >
          <ActivityIndicator size='large' color={currentTheme.spinnerColor} />
        </View>
      )}

      <ForceUpdate />

      <ModalDropdown theme={currentTheme} visible={citiesModalVisible} onItemPress={handleMarkerPress} onClose={() => setCitiesModalVisible(false)} />
    </View>
      )
}

const allowedLocationStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center'
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 40,
    lineHeight: 24
  },
  button: {
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  }
})
