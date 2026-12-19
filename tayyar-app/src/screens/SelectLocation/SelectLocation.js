import React, {
  useState,
  useContext,
  useLayoutEffect,
  useEffect,
  useRef,
  useCallback
} from 'react'
import { View, TouchableOpacity, StatusBar, Linking } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps'
import { theme } from '../../utils/themeColors'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import styles from './styles'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import screenOptions from './screenOptions'
import { useNavigation } from '@react-navigation/native'
import { useLocation } from '../../ui/hooks'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import darkMapStyle from '../../utils/DarkMapStyles'
import CustomMarker from '../../assets/SVG/imageComponents/CustomMarker'
import analytics from '../../utils/analytics'
import { Feather, EvilIcons } from '@expo/vector-icons'
import { customMapStyle } from '../../utils/customMapStyles'
import { useTranslation } from 'react-i18next'
import ModalDropdown from '../../components/Picker/ModalDropdown'
import Spinner from '../../components/Spinner/Spinner'
import { LocationContext } from '../../context/Location'

// Last-resort fallback only (Mansoura, Egypt) — the map centers on the user's known location first.
const LATITUDE = 31.0409
const LONGITUDE = 31.3785
const LATITUDE_DELTA = 0.02
const LONGITUDE_DELTA = 0.02

const parseCoord = (value) => {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

export default function SelectLocation(props) {
  const Analytics = analytics()

  const { t, i18n } = useTranslation()
  const { longitude, latitude, prevScreen } = props?.route?.params || {}
  const themeContext = useContext(ThemeContext)
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }
  const navigation = useNavigation()
  const inset = useSafeAreaInsets()
  const [loading, setLoading] = useState(false)
  const mapRef = useRef(null)
  const { getCurrentLocation, getLocationPermission } = useLocation()
  const { location } = useContext(LocationContext)

  const initialLat = parseCoord(latitude) ?? parseCoord(location?.latitude) ?? LATITUDE
  const initialLng = parseCoord(longitude) ?? parseCoord(location?.longitude) ?? LONGITUDE
  const hasKnownLocation =
    (parseCoord(latitude) ?? parseCoord(location?.latitude)) !== null &&
    (parseCoord(longitude) ?? parseCoord(location?.longitude)) !== null

  const [coordinates, setCoordinates] = useState({
    latitude: initialLat,
    longitude: initialLng,
    latitudeDelta: hasKnownLocation ? 0.003 : LATITUDE_DELTA,
    longitudeDelta: hasKnownLocation ? 0.003 : LONGITUDE_DELTA
  })
  const [modalVisible, setModalVisible] = useState(false)

  useEffect(() => {
    async function Track() {
      try {
        await Analytics.track(Analytics.events.NAVIGATE_TO_SELECTLOCATION)
      } catch (err) {
        if (__DEV__) console.warn('[SelectLocation] analytics track failed:', err)
      }
    }
    Track()
  }, [Analytics])

  const setCurrentLocation = useCallback(async() => {
    setLoading(true)
    try {
      const { status, canAskAgain } = await getLocationPermission()
      if (status !== 'granted' && !canAskAgain) {
        FlashMessage({
          message: t('locationPermissionMessage'),
          onPress: async() => {
            await Linking.openSettings()
          }
        })
        return
      }
      const { error, coords, message } = await getCurrentLocation()
      if (error || !coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
        FlashMessage({
          message: message || t('somethingWentWrong')
        })
        return
      }
      navigation.navigate('AddNewAddress', {
        latitude: coords.latitude,
        longitude: coords.longitude,
        prevScreen: prevScreen || null
      })
    } catch (_err) {
      FlashMessage({ message: t('somethingWentWrong') })
    } finally {
      setLoading(false)
    }
  }, [getLocationPermission, getCurrentLocation, navigation, prevScreen, t])

  useLayoutEffect(() => {
    navigation.setOptions(
      screenOptions({
        title: t('setLocation'),
        fontColor: currentTheme.newFontcolor,
        backColor: currentTheme.newheaderBG,
        iconColor: currentTheme.newIconColor,
        lineColor: currentTheme.newIconColor,
        setCurrentLocation,
        locationPrevScreen: prevScreen
      })
    )
  }, [
    navigation,
    t,
    currentTheme.newFontcolor,
    currentTheme.newheaderBG,
    currentTheme.newIconColor,
    setCurrentLocation,
    prevScreen
  ])

  const onRegionChangeComplete = (coords) => {
    if (
      coords &&
      Number.isFinite(coords.latitude) &&
      Number.isFinite(coords.longitude)
    ) {
      setCoordinates({ ...coords })
    }
  }

  const onItemPress = (city) => {
    setModalVisible(false)
    const lat = parseCoord(city?.latitude)
    const lng = parseCoord(city?.longitude)
    if (lat === null || lng === null) return

    navigation.navigate('AddNewAddress', {
      latitude: lat,
      longitude: lng,
      prevScreen: prevScreen || null
    })
  }

  return (
    <>
      <StatusBar
        barStyle={themeContext?.ThemeValue === 'Dark' ? 'light-content' : 'dark-content'}
      />
      <View style={styles().flex}>
        <View style={styles().mapView}>
          <MapView
            ref={mapRef}
            initialRegion={coordinates}
            region={coordinates}
            style={{ flex: 1 }}
            provider={PROVIDER_GOOGLE}
            showsTraffic={false}
            maxZoomLevel={15}
            customMapStyle={themeContext?.ThemeValue === 'Dark' ? darkMapStyle : customMapStyle}
            onRegionChangeComplete={onRegionChangeComplete}
          />
          <View style={styles().mainContainer}>
            <CustomMarker
              width={40}
              height={40}
              transform={[{ translateY: -20 }]}
              translateY={-20}
            />
          </View>
        </View>
        <View style={styles(currentTheme).container}>
          <TextDefault
            textColor={currentTheme.newFontcolor}
            H3
            bolder
            isRTL
            style={styles(currentTheme).heading}
          >
            {t('selectLocation')}
          </TextDefault>

          <TouchableOpacity
            activeOpacity={0.7}
            style={styles(currentTheme).button}
            onPress={setCurrentLocation}
            disabled={loading}
          >
            <View style={styles(currentTheme).icon}>
              <EvilIcons name='location' size={18} color='black' />
            </View>
            <TextDefault textColor={currentTheme.newFontcolor} H5 bold>
              {t('useCurrentLocation')}
            </TextDefault>
            {loading && (
              <Spinner
                size='small'
                backColor={currentTheme.color3}
                spinnerColor={currentTheme.main}
              />
            )}
          </TouchableOpacity>

          <View style={styles(currentTheme).line} />

          <TouchableOpacity
            activeOpacity={0.7}
            style={styles(currentTheme).button}
            onPress={() => setModalVisible(true)}
          >
            <View style={styles(currentTheme).icon}>
              <Feather name='list' size={18} color='black' />
            </View>

            <TextDefault textColor={currentTheme.newFontcolor} H5 bold>
              {t('browseCities')}
            </TextDefault>
          </TouchableOpacity>

          <View style={styles(currentTheme).line} />
        </View>
        <View style={{ paddingBottom: inset.bottom }} />
      </View>

      <ModalDropdown
        theme={currentTheme}
        visible={modalVisible}
        onItemPress={onItemPress}
        onClose={() => setModalVisible(false)}
      />
    </>
  )
}
