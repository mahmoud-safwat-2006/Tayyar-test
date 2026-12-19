import React, { useState, useContext, useEffect, useCallback } from 'react'
import {
  AppState,
  View,
  TouchableOpacity,
  Platform,
  Linking,
  StatusBar,
  ActivityIndicator
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import Modal from 'react-native-modal'
import { SafeAreaView } from 'react-native-safe-area-context'
import { profile as profileQuery } from '../../apollo/queries'

import {
  pushToken,
  updateNotificationStatus
} from '../../apollo/mutations'

import gql from 'graphql-tag'
import { useMutation } from '@apollo/client'
import styles from './styles'
import CheckboxBtn from '../../ui/FdCheckbox/CheckboxBtn'
import RadioButton from '../../ui/FdRadioBtn/RadioBtn'
import Spinner from '../../components/Spinner/Spinner'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import UserContext from '../../context/User'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import Constants from 'expo-constants'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import { alignment } from '../../utils/alignment'
import * as Device from 'expo-device'
import analytics from '../../utils/analytics'
import { HeaderBackButton } from '@react-navigation/elements'
import navigationService from '../../routes/navigationService'
import { MaterialIcons } from '@expo/vector-icons'
import { scale } from '../../utils/scaling'
import i18next from '../../../i18next'
import { useTranslation } from 'react-i18next'
import useNetworkStatus from '../../utils/useNetworkStatus'
import ErrorView from '../../components/ErrorView/ErrorView'

const LANGUAGE_STORAGE_KEY = 'tayyar-language'

const languageTypes = [
  { value: 'English', code: 'en', index: 0 },
  { value: 'العربية', code: 'ar', index: 1 }
]

const PUSH_TOKEN = gql`
  ${pushToken}
`
const UPDATE_NOTIFICATION_TOKEN = gql`
  ${updateNotificationStatus}
`
const PROFILE = gql`
  ${profileQuery}
`

const appVersion = Constants.expoConfig?.version ?? ''

function Settings(props) {
  const Analytics = analytics()

  const {
    profile,
    loadingProfile,
    errorProfile
  } = useContext(UserContext)
  const themeContext = useContext(ThemeContext)
  const currentTheme = theme[themeContext?.ThemeValue] || theme.Pink
  const isDarkTheme = themeContext?.ThemeValue === 'Dark'

  const { t } = useTranslation()

  const [languageName, languageNameSetter] = useState(languageTypes[0].value)
  const [orderNotification, orderNotificationSetter] = useState(false)
  const [offerNotification, offerNotificationSetter] = useState(false)
  const [modalVisible, modalVisibleSetter] = useState(false)
  const [loadinglang, setLoadingLang] = useState(false)
  const [activeRadio, activeRadioSetter] = useState(languageTypes[0].index)
  const [btnText, setBtnText] = useState(null)

  const { isConnected: connect } = useNetworkStatus()

  const [uploadToken] = useMutation(PUSH_TOKEN)
  const [mutate, { loading }] = useMutation(UPDATE_NOTIFICATION_TOKEN, {
    onCompleted,
    onError,
    refetchQueries: [{ query: PROFILE }]
  })

  const getPermission = useCallback(async() => {
    const { status } = await Notifications.getPermissionsAsync()
    return status
  }, [])

  const selectLanguage = useCallback(async() => {
    try {
      const storedLang = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      const activeLang = storedLang || i18next.language || 'en'
      const matched = languageTypes.find((el) => el.code === activeLang) || languageTypes[0]
      activeRadioSetter(matched.index)
      languageNameSetter(matched.value)
    } catch (error) {
      if (__DEV__) console.warn('[Settings] selectLanguage failed:', error)
    }
  }, [])

  const checkPermission = useCallback(async() => {
    try {
      const permission = await getPermission()
      if (permission !== 'granted' || !profile) {
        offerNotificationSetter(false)
        orderNotificationSetter(false)
      } else {
        offerNotificationSetter(Boolean(profile.isOfferNotification))
        orderNotificationSetter(Boolean(profile.isOrderNotification))
      }
    } catch (error) {
      if (__DEV__) console.warn('[Settings] checkPermission failed:', error)
    }
  }, [getPermission, profile])

  useEffect(() => {
    async function Track() {
      try {
        await Analytics.track(Analytics.events.NAVIGATE_TO_SETTINGS)
      } catch (err) {
        if (__DEV__) console.warn('[Settings] analytics track failed:', err)
      }
    }
    Track()
  }, [Analytics])

  useEffect(() => {
    if (Platform.OS === 'android') {
      StatusBar.setBackgroundColor(currentTheme.menuBar)
    }
    StatusBar.setBarStyle(isDarkTheme ? 'light-content' : 'dark-content')
  }, [currentTheme.menuBar, isDarkTheme])

  useEffect(() => {
    props?.navigation?.setOptions({
      headerRight: null,
      headerLeft: () => (
        <HeaderBackButton
          truncatedLabel=''
          backImage={() => (
            <View>
              <MaterialIcons name='arrow-back' size={25} color={currentTheme.newIconColor} />
            </View>
          )}
          onPress={() => {
            navigationService.goBack()
          }}
        />
      ),
      headerTitle: t('titleSettings'),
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
        elevation: 0
      }
    })
    selectLanguage()
    checkPermission()
  }, [
    props?.navigation,
    languageName,
    themeContext?.ThemeValue,
    currentTheme.newIconColor,
    currentTheme.newFontcolor,
    currentTheme.newheaderBG,
    t,
    selectLanguage,
    checkPermission
  ])

  useEffect(() => {
    const handleAppStateChange = async(nextAppState) => {
      if (nextAppState !== 'active') return
      try {
        const permission = await getPermission()
        if (permission === 'granted' && profile) {
          if (!profile.notificationToken && Device.isDevice) {
            const projectId = Constants.expoConfig?.extra?.eas?.projectId
            const tokenResponse = await Notifications.getExpoPushTokenAsync(
              projectId ? { projectId } : undefined
            )
            if (tokenResponse?.data) {
              uploadToken({ variables: { token: tokenResponse.data } })
            }
          }
          offerNotificationSetter(Boolean(profile.isOfferNotification))
          orderNotificationSetter(Boolean(profile.isOrderNotification))
        } else {
          offerNotificationSetter(false)
          orderNotificationSetter(false)
        }
      } catch (err) {
        if (__DEV__) console.warn('[Settings] AppState refresh failed:', err)
      }
    }

    const subscription = AppState.addEventListener('change', handleAppStateChange)
    return () => {
      subscription?.remove()
    }
  }, [getPermission, profile, uploadToken])

  useEffect(() => {
    if (errorProfile) {
      FlashMessage({
        message: t('errorInProfile')
      })
    }
  }, [errorProfile, t])

  function toggleTheme() {
    if (themeContext?.ThemeValue === 'Pink') {
      themeContext.dispatch({ type: 'Dark' })
    } else {
      themeContext?.dispatch?.({ type: 'Pink' })
    }
  }

  async function onSelectedLanguage() {
    if (loadinglang) return
    try {
      setLoadingLang(true)
      const selected = languageTypes.find((el) => el.index === activeRadio) || languageTypes[0]
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, selected.code)
      languageNameSetter(selected.value)
      await i18next.changeLanguage(selected.code)
      modalVisibleSetter(false)
    } catch (error) {
      if (__DEV__) console.warn('Error during language selection:', error)
    } finally {
      setLoadingLang(false)
    }
  }

  function onCompleted() {
    FlashMessage({
      message: t('notificationStatusUpdated')
    })
  }

  function onError(error) {
    const message =
      error?.graphQLErrors?.[0]?.message ||
      error?.networkError?.result?.errors?.[0]?.message ||
      error?.networkError?.message ||
      t('somethingWentWrong')

    FlashMessage({ message })
  }

  async function updateNotificationPreference(notificationCheck) {
    if (!Device.isDevice) {
      FlashMessage({
        message: t('notificationNotWork')
      })
      return
    }

    if (!profile) {
      FlashMessage({ message: t('loginRequired') })
      return
    }

    const permission = await getPermission()
    if (permission !== 'granted') {
      await Linking.openSettings()
      return
    }

    if (!profile.notificationToken) {
      await Linking.openSettings()
    }

    let orderNotify = orderNotification
    let offerNotify = offerNotification

    if (notificationCheck === 'offer') {
      offerNotify = !offerNotification
      offerNotificationSetter(offerNotify)
    }

    if (notificationCheck === 'order') {
      orderNotify = !orderNotification
      orderNotificationSetter(orderNotify)
    }

    mutate({
      variables: {
        offerNotification: offerNotify,
        orderNotification: orderNotify
      }
    })
  }

  if (loadingProfile) {
    return (
      <Spinner backColor={currentTheme.CustomLoadingBG} spinnerColor={currentTheme.main} />
    )
  }

  if (connect === false) return <ErrorView refetchFunctions={[]} />

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles().flex, styles(currentTheme).mainContainer]}
    >
      <View style={styles().flex}>
        <TouchableOpacity style={[styles(currentTheme).languageContainer]} onPress={() => modalVisibleSetter(true)}>
          <View style={{ flex: 1 }}>
            <View style={styles().changeLanguage}>
              <View>
                <TextDefault
                  numberOfLines={1}
                  textColor={currentTheme.fontSecondColor}
                >
                  {t('language')}
                </TextDefault>
              </View>
            </View>
            <TextDefault
              textColor={currentTheme.fontMainColor}
              bolder
              H5
              B700
              left
            >
              {languageName}
            </TextDefault>
          </View>
          <View style={{ flex: 1 }}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => modalVisibleSetter(true)}
              style={styles().button}
            >
              <TextDefault H5 bold textColor={currentTheme.editProfileButton}>
                {t('edit')}
              </TextDefault>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
        <View style={styles(currentTheme).mainContainerArea}>
          <View
            style={[
              styles(currentTheme).languageContainer,
              styles().checkboxSettings
            ]}
          >
            <View>
              <CheckboxBtn
                checked={orderNotification}
                onPress={() => {
                  updateNotificationPreference('order')
                  setBtnText('order')
                }}
              />
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                updateNotificationPreference('order')
                setBtnText('order')
              }}
            >
              <View style={styles().notificationChekboxContainer}>
                <TextDefault
                  numberOfLines={1}
                  textColor={currentTheme.darkBgFont}
                  style={alignment.MLsmall}
                >
                  {' '}
                  {t('receivePushNotification')}{' '}
                </TextDefault>
              </View>
              {loading && btnText === 'order' && (
                <View>
                  <Spinner size='small' backColor='transparent' spinnerColor={currentTheme.main} />
                </View>
              )}
            </TouchableOpacity>
          </View>
          <View
            style={[
              styles(currentTheme).languageContainer,
              styles().checkboxSettings
            ]}
          >
            <View>
              <CheckboxBtn
                checked={offerNotification}
                onPress={() => {
                  updateNotificationPreference('offer')
                  setBtnText('offer')
                }}
              />
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                updateNotificationPreference('offer')
                setBtnText('offer')
              }}
            >
              <View style={styles(currentTheme).notificationChekboxContainer}>
                <TextDefault
                  numberOfLines={1}
                  textColor={currentTheme.darkBgFont}
                  style={alignment.MLsmall}
                >
                  {' '}
                  {t('receiveOfferByEmail')}{' '}
                </TextDefault>
              </View>
              {loading && btnText === 'offer' && (
                <View>
                  <Spinner size='small' backColor='transparent' spinnerColor={currentTheme.main} />
                </View>
              )}
            </TouchableOpacity>
          </View>
          <View
            style={[
              styles(currentTheme).languageContainer,
              styles().checkboxSettings
            ]}
          >
            <View>
              <CheckboxBtn checked={isDarkTheme} onPress={toggleTheme} />
            </View>
            <TouchableOpacity activeOpacity={0.7} onPress={toggleTheme}>
              <View style={styles().notificationChekboxContainer}>
                <TextDefault
                  numberOfLines={1}
                  textColor={currentTheme.darkBgFont}
                  style={alignment.MLsmall}
                >
                  {' '}
                  {t('turnOnDarkTheme')}{' '}
                </TextDefault>
              </View>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles().versionContainer}>
          <TextDefault textColor={currentTheme.statusSecondColor}>
            {t('version', { defaultValue: 'Version' })}: {appVersion}
          </TextDefault>
        </View>
      </View>

      {/* Modal for language Changes */}
      <Modal
        isVisible={modalVisible}
        onBackdropPress={() => modalVisibleSetter(false)}
        onBackButtonPress={() => modalVisibleSetter(false)}
      >
        <View style={styles(currentTheme).modalContainer}>
          <TextDefault
            textColor={currentTheme.fontMainColor}
            bolder
            H5
            style={alignment.MBsmall}
          >
            {t('selectLanguage')}
          </TextDefault>

          {languageTypes.map((item) => (
            <TouchableOpacity
              activeOpacity={0.7}
              key={item.code}
              onPress={() => activeRadioSetter(item.index)}
              style={[styles(currentTheme).radioContainer]}
            >
              <RadioButton
                animation='bounceIn'
                size={13}
                outerColor={currentTheme.iconColorDark}
                innerColor={currentTheme.main}
                isSelected={activeRadio === item.index}
                onPress={() => activeRadioSetter(item.index)}
              />
              <TextDefault
                numberOfLines={1}
                textColor={currentTheme.fontMainColor}
                bold
                style={alignment.MLsmall}
              >
                {item.value}
              </TextDefault>
            </TouchableOpacity>
          ))}
          <View style={styles().modalButtonsContainer}>
            <TouchableOpacity
              activeOpacity={0.7}
              style={styles().modalButtons}
              onPress={() => modalVisibleSetter(false)}
              disabled={loadinglang}
            >
              <TextDefault
                numberOfLines={1}
                textColor={currentTheme.main}
                small
                bolder
                uppercase
              >
                {t('Cancel')}
              </TextDefault>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              style={styles().modalButtons}
              onPress={onSelectedLanguage}
              disabled={loadinglang}
            >
              <TextDefault
                textColor={currentTheme.main}
                bolder
                uppercase
                small
              >
                {t('Select')}
              </TextDefault>
            </TouchableOpacity>
          </View>
          {loadinglang && (
            <View style={styles().loadingContainer}>
              <ActivityIndicator size='large' color={currentTheme.tagColor} />
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  )
}

export default Settings
