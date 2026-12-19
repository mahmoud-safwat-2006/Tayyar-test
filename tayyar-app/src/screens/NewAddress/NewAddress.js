import React, { useState, useRef, useEffect, useContext, useLayoutEffect } from 'react'
import { View, TouchableOpacity, Platform, KeyboardAvoidingView, ScrollView, Image } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { OutlinedTextField } from 'react-native-material-textfield'
import MapView, { PROVIDER_DEFAULT } from 'react-native-maps'
import * as Location from 'expo-location'
import gql from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { MaterialIcons, Entypo, Foundation } from '@expo/vector-icons'
import { HeaderBackButton } from '@react-navigation/elements'
import { useTranslation } from 'react-i18next'
import styles from './styles'
import { scale } from '../../utils/scaling'
import { createAddress } from '../../apollo/mutations'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import { alignment } from '../../utils/alignment'
import { LocationContext } from '../../context/Location'
import { mapStyle } from '../../utils/mapStyle'
import SearchModal from '../../components/Address/SearchModal'
import analytics from '../../utils/analytics'
import navigationService from '../../routes/navigationService'
import useNetworkStatus from '../../utils/useNetworkStatus'
import ErrorView from '../../components/ErrorView/ErrorView'

const CREATE_ADDRESS = gql`
  ${createAddress}
`

const labelValues = [
  {
    title: 'Home',
    value: 'Home',
    icon: <Entypo name='home' size={24} />
  },
  {
    title: 'Work',
    value: 'Work',
    icon: <MaterialIcons name='work' size={24} />
  },
  {
    title: 'Other',
    value: 'Other',
    icon: <Foundation name='heart' size={24} />
  }
]

const LATITUDE = 31.0409
const LONGITUDE = 31.3785
const LATITUDE_DELTA = 0.0022
const LONGITUDE_DELTA = 0.0021

function NewAddress(props) {
  const Analytics = analytics()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.dir() === 'rtl'
  const addressRef = useRef()
  const inset = useSafeAreaInsets()
  const [modalVisible, setModalVisible] = useState(false)
  const routeLocation = props?.route?.params?.location || null
  const { setLocation } = useContext(LocationContext)
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [deliveryDetails, setDeliveryDetails] = useState('')
  const [deliveryAddressError, setDeliveryAddressError] = useState('')
  const [deliveryDetailsError, setDeliveryDetailsError] = useState('')
  const [selectedLabel, setSelectedLabel] = useState(labelValues[0].value)
  const [region, setRegion] = useState({
    latitude: Number.isFinite(Number(routeLocation?.latitude))
      ? Number(routeLocation.latitude)
      : LATITUDE,
    latitudeDelta: LATITUDE_DELTA,
    longitude: Number.isFinite(Number(routeLocation?.longitude))
      ? Number(routeLocation.longitude)
      : LONGITUDE,
    longitudeDelta: LONGITUDE_DELTA
  })

  const regionObj = props?.route?.params?.regionChange || null
  const themeContext = useContext(ThemeContext)
  const currentTheme = theme[themeContext?.ThemeValue]
  const { isConnected: connect } = useNetworkStatus()

  useEffect(() => {
    async function track() {
      try {
        if (Analytics?.events?.NAVIGATE_TO_NEWADDRESS) {
          await Analytics.track(Analytics.events.NAVIGATE_TO_NEWADDRESS)
        }
      } catch (e) {
        // Ignore analytics failures
      }
    }
    track()
  }, [Analytics])

  useLayoutEffect(() => {
    props?.navigation?.setOptions({
      headerRight: null,
      title: t('addAddress'),
      headerTitleAlign: 'center',
      headerTitleStyle: {
        color: currentTheme.newFontcolor,
        fontWeight: 'bold'
      },
      headerTitleContainerStyle: {
        marginTop: '2%',
        paddingLeft: scale(25),
        paddingRight: scale(25),
        height: '75%',
        marginLeft: 0
      },
      headerStyle: {
        backgroundColor: currentTheme.newheaderBG,
        elevation: 1
      },
      headerLeft: () => (
        <HeaderBackButton
          truncatedLabel=''
          backImage={() => (
            <View>
              <MaterialIcons
                name={isRTL ? 'arrow-forward' : 'arrow-back'}
                size={30}
                color={currentTheme.newFontcolor}
              />
            </View>
          )}
          onPress={() => {
            navigationService.goBack()
          }}
        />
      )
    })
  }, [
    props?.navigation,
    t,
    isRTL,
    currentTheme.newFontcolor,
    currentTheme.newheaderBG
  ])

  function regionChange(nextRegion) {
    if (!nextRegion?.latitude || !nextRegion?.longitude) return
    Location.reverseGeocodeAsync({
      latitude: nextRegion.latitude,
      longitude: nextRegion.longitude
    })
      .then((results) => {
        if (results?.length) {
          const geo = results[0]
          const formattedAddress = [
            geo?.streetNumber,
            geo?.street,
            geo?.district,
            geo?.city,
            geo?.region,
            geo?.country
          ]
            .filter(Boolean)
            .join(', ')
          if (formattedAddress) {
            setDeliveryAddress(formattedAddress)
            addressRef.current?.setValue?.(formattedAddress)
          }
          setRegion(nextRegion)
        }
      })
      .catch((error) => {
        if (__DEV__) {
          console.log('Error : regionChange', error)
        }
      })
  }

  useEffect(() => {
    if (regionObj) {
      regionChange(regionObj)
    } else {
      regionChange(region)
    }
  }, [regionObj])

  function onCompleted(responseData) {
    FlashMessage({
      message: t('addressUpdated')
    })
    const addresses = responseData?.createAddress?.addresses || []
    const address =
      addresses.find((a) => a.selected) || addresses[addresses.length - 1]
    const cartAddress = props?.route?.params?.backScreen || null
    const lat = parseFloat(address?.location?.coordinates?.[1])
    const lng = parseFloat(address?.location?.coordinates?.[0])
    if (address) {
      setLocation({
        ...address,
        latitude: Number.isFinite(lat) ? lat : region.latitude,
        longitude: Number.isFinite(lng) ? lng : region.longitude
      })
    }
    if (cartAddress === 'Cart') {
      props?.navigation?.navigate('Cart')
    } else {
      props?.navigation?.goBack()
    }
  }

  function onError(error) {
    if (__DEV__) {
      console.log(error)
    }
    FlashMessage({
      message: `${t('errorOccured')} ${error?.message || ''}`.trim()
    })
  }

  const [mutate, { loading }] = useMutation(CREATE_ADDRESS, {
    onCompleted,
    onError
  })

  const onOpen = () => {
    setModalVisible(true)
  }

  const onClose = () => {
    setModalVisible(false)
  }

  const onSubmit = (deliveryAddressGeo, coordinates) => {
    setDeliveryAddress(deliveryAddressGeo)
    addressRef.current?.setValue?.(deliveryAddressGeo)
    if (coordinates?.lat != null && coordinates?.lng != null) {
      setRegion((prev) => ({
        ...prev,
        longitude: coordinates.lng,
        latitude: coordinates.lat
      }))
    }
    setModalVisible(false)
  }

  if (connect === false) return <ErrorView refetchFunctions={[]} />

  return (
    <>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'android' ? 20 : 0}
        style={styles(currentTheme).flex}
        enabled={!modalVisible}
      >
        <View style={styles().flex}>
          <View style={styles(currentTheme).mapContainer}>
            <MapView
              style={styles().flex}
              scrollEnabled={false}
              zoomEnabled={false}
              zoomControlEnabled={false}
              rotateEnabled={false}
              cacheEnabled
              showsUserLocation={false}
              customMapStyle={mapStyle}
              initialRegion={{
                latitude: LATITUDE,
                latitudeDelta: LATITUDE_DELTA,
                longitude: LONGITUDE,
                longitudeDelta: LONGITUDE_DELTA
              }}
              region={region}
              provider={PROVIDER_DEFAULT}
              onPress={() => {
                props?.navigation?.navigate('FullMap', {
                  latitude: region.latitude,
                  longitude: region.longitude,
                  currentScreen: 'NewAddress'
                })
              }}
            />
            <View style={styles().imageContainer}>
              <Image source={require('../../assets/images/user.png')} width={20} />
            </View>
          </View>

          <ScrollView
            style={{ flex: 1, backgroundColor: currentTheme.themeBackground }}
            contentContainerStyle={{ flexGrow: 1 }}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles(currentTheme).subContainer}>
              <View style={styles(currentTheme).upperContainer}>
                <View style={styles(currentTheme).addressContainer}>
                  <View style={styles(currentTheme).geoLocation}>
                    <View style={{ width: '100%' }}>
                      <OutlinedTextField
                        placeholder={t('deliveryAddress')}
                        error={deliveryAddressError}
                        ref={addressRef}
                        value={deliveryAddress}
                        label={t('fullDeliveryAddress')}
                        labelFontSize={scale(12)}
                        fontSize={scale(12)}
                        renderRightAccessory={() => (
                          <TouchableOpacity onPress={onOpen}>
                            <MaterialIcons
                              name='edit'
                              size={18}
                              color={currentTheme.darkBgFont}
                            />
                          </TouchableOpacity>
                        )}
                        maxLength={100}
                        textColor={currentTheme.darkBgFont}
                        baseColor={currentTheme.darkBgFont}
                        errorColor={currentTheme.textErrorColor}
                        tintColor={!deliveryAddressError ? currentTheme.tagColor : 'red'}
                        labelTextStyle={{
                          fontSize: scale(12),
                          paddingTop: scale(1)
                        }}
                        onChangeText={(text) => {
                          setDeliveryAddress(text)
                        }}
                        onBlur={() => {
                          setDeliveryAddressError(
                            !deliveryAddress.trim().length
                              ? t('DeliveryAddressIsRequired')
                              : null
                          )
                        }}
                      />
                    </View>
                  </View>
                  <View style={{ ...alignment.MTlarge }} />
                  <OutlinedTextField
                    placeholder={t('aptFloor')}
                    error={deliveryDetailsError}
                    label={t('deliveryDetails')}
                    labelFontSize={scale(12)}
                    fontSize={scale(12)}
                    textAlignVertical='top'
                    multiline={false}
                    maxLength={30}
                    textColor={currentTheme.darkBgFont}
                    baseColor={currentTheme.darkBgFont}
                    errorColor={currentTheme.textErrorColor}
                    tintColor={!deliveryDetailsError ? currentTheme.tagColor : 'red'}
                    labelOffset={{ y1: -5 }}
                    labelTextStyle={{
                      fontSize: scale(12),
                      paddingTop: scale(1)
                    }}
                    value={deliveryDetails}
                    onChangeText={(text) => {
                      setDeliveryDetails(text)
                    }}
                    onBlur={() => {
                      setDeliveryDetailsError(
                        !deliveryDetails.trim().length
                          ? t('DeliveryAddressIsRequired')
                          : null
                      )
                    }}
                  />
                </View>

                <View style={styles().labelButtonContainer}>
                  <View style={styles().labelTitleContainer}>
                    <View style={styles().horizontalLine} />
                    <TextDefault textColor={currentTheme.fontMainColor} h5 bolder>
                      {t('addLabel')}
                    </TextDefault>
                  </View>
                  <View style={styles().buttonInline}>
                    {labelValues.map((label, index) => (
                      <React.Fragment key={index}>
                        <TouchableOpacity
                          activeOpacity={0.5}
                          style={
                            selectedLabel === label.value
                              ? styles(currentTheme).activeLabel
                              : styles(currentTheme).labelButton
                          }
                          onPress={() => {
                            setSelectedLabel(label.value)
                          }}
                        >
                          <TextDefault
                            textColor={
                              selectedLabel === label.value
                                ? currentTheme.iconColorPink
                                : currentTheme.fontMainColor
                            }
                            bold
                            center
                          >
                            {label.icon}
                          </TextDefault>
                        </TouchableOpacity>
                      </React.Fragment>
                    ))}
                  </View>

                  <View style={styles().textbuttonInline}>
                    {labelValues.map((label, index) => (
                      <React.Fragment key={index}>
                        <TextDefault
                          style={styles().titlebuttonInline}
                          textColor={currentTheme.fontMainColor}
                          bold
                          center
                        >
                          {t(label.title)}
                        </TextDefault>
                      </React.Fragment>
                    ))}
                  </View>
                </View>
              </View>
            </View>

            <TouchableOpacity
              disabled={loading}
              onPress={() => {
                if (loading) return
                const addressErr = !deliveryAddress.trim().length
                  ? t('DeliveryAddressIsRequired')
                  : null
                const detailsErr = !deliveryDetails.trim().length
                  ? t('DeliveryAddressIsRequired')
                  : null

                setDeliveryAddressError(addressErr)
                setDeliveryDetailsError(detailsErr)

                if (addressErr === null && detailsErr === null) {
                  mutate({
                    variables: {
                      addressInput: {
                        latitude: `${region.latitude}`,
                        longitude: `${region.longitude}`,
                        deliveryAddress: deliveryAddress.trim(),
                        details: deliveryDetails.trim(),
                        label: selectedLabel
                      }
                    }
                  })
                }
              }}
              activeOpacity={0.5}
              style={styles(currentTheme).saveBtnContainer}
            >
              <TextDefault textColor={currentTheme.black} H5 bold>
                {t('saveContBtn')}
              </TextDefault>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      {modalVisible
        ? (
        <SearchModal visible={modalVisible} onClose={onClose} onSubmit={onSubmit} />
          )
        : null}

      <View
        style={{
          paddingBottom: inset.bottom,
          backgroundColor: currentTheme.themeBackground
        }}
      />
    </>
  )
}

export default NewAddress
