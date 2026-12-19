import React, { useState, useRef, useContext, useEffect, useMemo, useCallback } from 'react'
import { View, TouchableOpacity, KeyboardAvoidingView, Platform, StatusBar, Modal, ScrollView, AppState, Linking, Switch, ActivityIndicator } from 'react-native'
import { useMutation } from '@apollo/client'
import gql from 'graphql-tag'
import { scale } from '../../utils/scaling'
import { Deactivate, pushToken, updateNotificationStatus } from '../../apollo/mutations'
import { theme } from '../../utils/themeColors'
import UserContext from '../../context/User'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import styles from './styles'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import { useNavigation } from '@react-navigation/native'
import analytics from '../../utils/analytics'
import { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import Spinner from '../../components/Spinner/Spinner'
import ButtonContainer from '../../components/Account/ButtonContainer/ButtonContainer'
import LogoutModal from '../../components/Sidebar/LogoutModal/LogoutModal'
import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import LanguageModal, { languageTypes } from '../../components/LanguageModalize/LanguageModal'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Localization from 'expo-localization'
import Constants from 'expo-constants'

import useNetworkStatus from '../../utils/useNetworkStatus'
import ErrorView from '../../components/ErrorView/ErrorView'
import { Divider, ScreenHeader, useMultivendorTheme } from '../../ui/designSystem'

const PUSH_TOKEN = gql`
  ${pushToken}
`
const UPDATE_NOTIFICATION_TOKEN = gql`
  ${updateNotificationStatus}
`

const DEACTIVATE = gql`
  ${Deactivate}
`

function Account(props) {
  const Analytics = analytics()
  const navigation = useNavigation()
  const { t, i18n } = useTranslation()
  const [toggleView, setToggleView] = useState(true)
  const [showPass, setShowPass] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [lngModalVisible, setLngModalVisible] = useState(false)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)
  const [selectedLanguage, setselectedLanguage] = useState('')
  const [spinnerLoading, setSpinnerLoading] = useState(false)
  // Once the profile has rendered once, we never blank the screen for a
  // background refetch again (prevents the toggle-triggered content flicker).
  const hasLoadedProfileRef = useRef(false)
  const stableProfileRef = useRef(null)

  const [orderNotification, orderNotificationSetter] = useState(false)
  const [offerNotification, offerNotificationSetter] = useState(false)
  const [btnText, setBtnText] = useState(null)
  const [uploadToken] = useMutation(PUSH_TOKEN)
  const { logout, profile, loadingProfile, errorProfile } = useContext(UserContext)
  const themeContext = useContext(ThemeContext)
  const { isConnected: connect } = useNetworkStatus()
  const [mutate, { loading }] = useMutation(UPDATE_NOTIFICATION_TOKEN, {
    onCompleted,
    onError
  })

  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }
  const { tokens } = useMultivendorTheme()
  const accountTheme = useMemo(
    () => ({ ...tokens, isRTL: currentTheme.isRTL }),
    [currentTheme.isRTL, tokens]
  )
  const resolvedProfile = useMemo(() => {
    if (!profile) return stableProfileRef.current
    return {
      ...(stableProfileRef.current ?? {}),
      ...profile
    }
  }, [profile])
  const safeOrderNotification = orderNotification ?? resolvedProfile?.isOrderNotification ?? false
  const safeOfferNotification = offerNotification ?? resolvedProfile?.isOfferNotification ?? false

  const getPermission = useCallback(async() => {
    const { status } = await Notifications.getPermissionsAsync()
    return status
  }, [])

  const checkPermission = useCallback(async() => {
    try {
      const permission = await getPermission()
      if (permission !== 'granted') {
        offerNotificationSetter(false)
        orderNotificationSetter(false)
      } else {
        offerNotificationSetter(Boolean(resolvedProfile?.isOfferNotification))
        orderNotificationSetter(Boolean(resolvedProfile?.isOrderNotification))
      }
    } catch (err) {
      if (__DEV__) console.warn('[Account] checkPermission failed:', err)
    }
  }, [getPermission, resolvedProfile?.isOfferNotification, resolvedProfile?.isOrderNotification])

  const fetchSelectedLanguage = useCallback(async() => {
    try {
      const langCode = await AsyncStorage.getItem('tayyar-language')
      if (langCode) {
        const matchedByCode = languageTypes.find((langType) => langType.code === langCode)
        if (matchedByCode) {
          setselectedLanguage(matchedByCode.value)
          return
        }
      }

      const storedLangName = await AsyncStorage.getItem('tayyar-language-name')
      if (storedLangName) {
        setselectedLanguage(storedLangName)
        return
      }

      const deviceLangCode =
        Localization.getLocales?.()?.[0]?.languageCode ||
        Localization?.locale?.split('-')[0] ||
        i18n.language ||
        'en'
      const matchedLanguage = languageTypes.find((langType) => langType.code === deviceLangCode)
      setselectedLanguage(matchedLanguage ? matchedLanguage.value : 'English')
    } catch (err) {
      if (__DEV__) console.warn('[Account] fetchSelectedLanguage failed:', err)
      setselectedLanguage('English')
    }
  }, [i18n.language])

  useEffect(() => {
    if (Platform.OS === 'android') {
      StatusBar.setBackgroundColor(currentTheme.menuBar)
    }
    StatusBar.setBarStyle(themeContext?.ThemeValue === 'Dark' ? 'light-content' : 'dark-content')
  }, [currentTheme.menuBar, themeContext?.ThemeValue])

  useEffect(() => {
    async function Track() {
      try {
        await Analytics.track(Analytics.events.NAVIGATE_TO_PROFILE)
      } catch (err) {
        if (__DEV__) console.warn('[Account] analytics track failed:', err)
      }
    }
    Track()
  }, [Analytics])

  useEffect(() => {
    props.navigation.setOptions({
      headerShown: false,
      passChecker: showPass,
      closeIcon: toggleView,
      closeModal: setToggleView,
      modalSetter: setModalVisible,
      passwordButton: setShowPass
    })
    checkPermission()
  }, [props.navigation, showPass, toggleView, themeContext?.ThemeValue, selectedLanguage, checkPermission])

  useEffect(() => {
    const handleAppStateChange = async(nextAppState) => {
      if (nextAppState !== 'active') return
      try {
        const permission = await getPermission()
        if (permission === 'granted') {
          if (!resolvedProfile?.notificationToken && Device.isDevice) {
            const projectId = Constants.expoConfig?.extra?.eas?.projectId
            const tokenResponse = await Notifications.getExpoPushTokenAsync(
              projectId ? { projectId } : undefined
            )
            if (tokenResponse?.data) {
              uploadToken({ variables: { token: tokenResponse.data } })
            }
          }
          offerNotificationSetter(Boolean(resolvedProfile?.isOfferNotification))
          orderNotificationSetter(Boolean(resolvedProfile?.isOrderNotification))
        } else {
          offerNotificationSetter(false)
          orderNotificationSetter(false)
        }
      } catch (err) {
        if (__DEV__) console.warn('[Account] AppState refresh failed:', err)
      }
    }

    const subscription = AppState.addEventListener('change', handleAppStateChange)
    return () => {
      subscription?.remove()
    }
  }, [getPermission, resolvedProfile, uploadToken])

  useEffect(() => {
    if (profile) {
      stableProfileRef.current = {
        ...(stableProfileRef.current ?? {}),
        ...profile
      }
    }
  }, [profile])

  useEffect(() => {
    if (loading) return
    orderNotificationSetter(resolvedProfile?.isOrderNotification ?? false)
    offerNotificationSetter(resolvedProfile?.isOfferNotification ?? false)
  }, [loading, resolvedProfile])

  useEffect(() => {
    if (!lngModalVisible) {
      fetchSelectedLanguage()
    }
  }, [lngModalVisible, fetchSelectedLanguage])

  useEffect(() => {
    if (errorProfile) {
      FlashMessage({
        message: t('errorInProfile')
      })
    }
  }, [errorProfile, t])

  useEffect(() => {
    return () => {
      setSpinnerLoading(false)
    }
  }, [])

  async function requestPermission() {
    const { status: existingStatus } = await Notifications.getPermissionsAsync()
    let finalStatus = existingStatus

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync()
      finalStatus = status
    }

    return finalStatus
  }

  function toggleTheme() {
    if (themeContext?.ThemeValue === 'Pink') {
      themeContext.dispatch({ type: 'Dark' })
    } else {
      themeContext?.dispatch?.({ type: 'Pink' })
    }
  }

  const onCompletedDeactivate = () => {
    setDeleteModalVisible(false)
    // The auth-gated navigator remounts to guest Discovery once logout clears
    // the token — no manual navigation.
    logout()
      .then(() => {
        FlashMessage({ message: t('accountDeactivated'), duration: 5000 })
      })
      .catch((error) => {
        if (__DEV__) console.warn('[Account] logout after deactivate failed:', error)
      })
  }

  const onErrorDeactivate = (error) => {
    const message =
      error?.graphQLErrors?.[0]?.message ||
      error?.networkError?.result?.errors?.[0]?.message ||
      error?.networkError?.message ||
      t('deleteAccountError', { defaultValue: "Couldn't delete account. Please try again later" })

    FlashMessage({ message })
  }

  const [deactivated, { loading: deactivateLoading }] = useMutation(DEACTIVATE, {
    onCompleted: onCompletedDeactivate,
    onError: onErrorDeactivate
  })

  const handleCancel = () => {
    setModalVisible(false)
  }

  const handleLogout = async() => {
    try {
      setSpinnerLoading(true)
      setModalVisible(false)
      try {
        await Analytics.track(Analytics.events.USER_LOGGED_OUT)
        await Analytics.identify(null, null)
      } catch (analyticsError) {
        if (__DEV__) console.warn('[Account] analytics logout failed:', analyticsError)
      }
      // logout() clears the token; the auth-gated navigator remounts itself to
      // the guest Discovery screen.
      await logout()
      FlashMessage({ message: t('logoutMessage') })
    } catch (error) {
      setSpinnerLoading(false)
      if (__DEV__) console.warn('Error during logout:', error)
    }
  }

  const logoutClick = () => {
    setModalVisible(true)
  }

  async function deactivatewithemail() {
    if (!resolvedProfile?.email || deactivateLoading) return
    try {
      await deactivated({
        variables: { isActive: false, email: resolvedProfile.email }
      })
    } catch (error) {
      if (__DEV__) console.warn('Error during deactivation mutation:', error)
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

    const permission = await requestPermission()

    if (permission !== 'granted') {
      FlashMessage({
        message: t('notificationPermissionDenied', {
          defaultValue: 'Please enable notifications in Settings'
        })
      })
      await Linking.openSettings()
      return
    }

    if (!resolvedProfile?.notificationToken) {
      try {
        const projectId = Constants.expoConfig?.extra?.eas?.projectId
        const tokenResponse = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined
        )
        if (tokenResponse?.data) {
          await uploadToken({ variables: { token: tokenResponse.data } })
        }
      } catch (error) {
        if (__DEV__) console.warn('Error getting push token:', error)
        FlashMessage({
          message: t('notificationTokenError', {
            defaultValue: 'Error setting up notifications'
          })
        })
        return
      }
    }

    let orderNotify = safeOrderNotification
    let offerNotify = safeOfferNotification

    if (notificationCheck === 'offer') {
      offerNotify = !safeOfferNotification
      offerNotificationSetter(offerNotify)
    }

    if (notificationCheck === 'order') {
      orderNotify = !safeOrderNotification
      orderNotificationSetter(orderNotify)
    }

    mutate({
      variables: {
        offerNotification: offerNotify,
        orderNotification: orderNotify
      }
    })
  }

  // Show the full-screen loader ONLY until the profile has loaded the first time.
  if (resolvedProfile) hasLoadedProfileRef.current = true
  if ((loadingProfile && !hasLoadedProfileRef.current) || spinnerLoading) {
    return <Spinner backColor={currentTheme.CustomLoadingBG} spinnerColor={currentTheme.main} />
  }

  if (connect === false) return <ErrorView refetchFunctions={[]} />

  return (
    <>
      <View style={styles(currentTheme).formContainer}>
        <ScreenHeader title={t('Account')} border />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles(currentTheme).flex}>
          <ScrollView
            style={styles().flex}
            contentContainerStyle={styles(accountTheme).screenContent}
            showsVerticalScrollIndicator={false}
            alwaysBounceVertical={false}
          >
            <View style={styles(currentTheme).mainContainer}>
              <View style={styles(currentTheme).subContainer}>
                <View>
                  <ButtonContainer title={t('email')} detail={resolvedProfile?.email} status={resolvedProfile?.emailIsVerified ? 'verified' : 'notVerified'} onPress='null' />
                  <Divider insetStart={tokens.spacing.lg} insetEnd={tokens.spacing.lg} />
                  <ButtonContainer
                    title={t('phone')}
                    detail={resolvedProfile?.phone}
                    status={resolvedProfile?.phoneIsVerified ? 'verified' : 'notVerified'}
                    onPress={() =>
                      navigation.navigate('PhoneNumber', {
                        prevScreen: 'Account'
                      })
                    }
                  />
                  <Divider insetStart={tokens.spacing.lg} insetEnd={tokens.spacing.lg} />
                  <ButtonContainer
                    title={t('name')}
                    detail={resolvedProfile?.name}
                    status='null'
                    onPress={() =>
                      navigation.navigate('EditName', {
                        name: resolvedProfile?.name,
                        phone: resolvedProfile?.phone
                      })
                    }
                  />
                  <Divider insetStart={tokens.spacing.lg} insetEnd={tokens.spacing.lg} />
                  <ButtonContainer
                    title={t('language')}
                    detail={selectedLanguage}
                    status='null'
                    onPress={() => setLngModalVisible(true)}
                  />
                  <Divider insetStart={tokens.spacing.lg} insetEnd={tokens.spacing.lg} />
                  <ButtonContainer title={t('DeleteAccount')} detail='' status='null' onPress={() => setDeleteModalVisible(true)} />
                </View>

                <View style={styles(currentTheme).mainContainerArea}>
                  <TextDefault
                    bolder
                    textColor={tokens.colors.textPrimary}
                    style={styles(accountTheme).sectionTitle}
                    isRTL
                  >
                    {t('titleSettings')}
                  </TextDefault>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles(accountTheme).preferenceRow}
                    onPress={() => {
                      updateNotificationPreference('order')
                      setBtnText('order')
                    }}
                  >
                    <TextDefault textColor={tokens.colors.textSecondary} style={styles(accountTheme).preferenceText} isRTL>
                      {t('receivePushNotification')}
                    </TextDefault>
                    {loading && btnText === 'order'
                      ? (
                      <ActivityIndicator size='small' color={tokens.colors.accent} />
                        )
                      : (
                      <Switch
                        trackColor={{ false: tokens.colors.surfaceElevated, true: tokens.colors.accent }}
                        thumbColor={tokens.isDark ? tokens.colors.textPrimary : '#ffffff'}
                        ios_backgroundColor={tokens.colors.surfaceElevated}
                        onValueChange={() => {
                          updateNotificationPreference('order')
                          setBtnText('order')
                        }}
                        value={safeOrderNotification}
                      />
                        )}
                  </TouchableOpacity>
                  <Divider insetStart={tokens.spacing.lg} insetEnd={tokens.spacing.lg} />
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles(accountTheme).preferenceRow}
                    onPress={() => {
                      updateNotificationPreference('offer')
                      setBtnText('offer')
                    }}
                  >
                    <TextDefault textColor={tokens.colors.textSecondary} style={styles(accountTheme).preferenceText} isRTL>
                      {t('receiveOfferByEmail')}
                    </TextDefault>
                    <View style={styles(accountTheme).controlRow}>
                      {loading && btnText === 'offer' && <ActivityIndicator size='small' color={tokens.colors.accent} />}
                      <Switch
                        trackColor={{ false: tokens.colors.surfaceElevated, true: tokens.colors.accent }}
                        thumbColor={tokens.isDark ? tokens.colors.textPrimary : '#ffffff'}
                        ios_backgroundColor={tokens.colors.surfaceElevated}
                        onValueChange={() => {
                          updateNotificationPreference('offer')
                          setBtnText('offer')
                        }}
                        value={safeOfferNotification}
                      />
                    </View>
                  </TouchableOpacity>
                  <Divider insetStart={tokens.spacing.lg} insetEnd={tokens.spacing.lg} />
                  <TouchableOpacity activeOpacity={0.7} style={styles(accountTheme).preferenceRow} onPress={toggleTheme}>
                    <TextDefault textColor={tokens.colors.textSecondary} style={styles(accountTheme).preferenceText} isRTL>
                      {t('turnOnDarkTheme')}
                    </TextDefault>
                    <Switch
                      trackColor={{ false: tokens.colors.surfaceElevated, true: tokens.colors.accent }}
                      thumbColor={tokens.isDark ? tokens.colors.textPrimary : '#ffffff'}
                      ios_backgroundColor={tokens.colors.surfaceElevated}
                      onValueChange={toggleTheme}
                      value={themeContext?.ThemeValue === 'Dark'}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles(accountTheme).sectionBlock}>
                  <TextDefault bolder textColor={tokens.colors.textPrimary} style={styles(accountTheme).sectionTitle} isRTL>
                    {t('legal')}
                  </TextDefault>
                  <ButtonContainer
                    title={t('serviceTerms')}
                    detail=''
                    status='null'
                    onPress={() => {
                      Linking.openURL('https://multivendor.tayyar.com/terms').catch(() => {})
                    }}
                  />
                  <Divider insetStart={tokens.spacing.lg} insetEnd={tokens.spacing.lg} />

                  <ButtonContainer
                    title={t('privacyPolicy')}
                    detail=''
                    status='null'
                    onPress={() => {
                      Linking.openURL('https://multivendor.tayyar.com/privacy').catch(() => {})
                    }}
                  />
                </View>

                <View style={styles(accountTheme).containerButton}>
                  <TouchableOpacity activeOpacity={0.5} style={styles(accountTheme).addButton} onPress={logoutClick}>
                    <View style={styles(currentTheme).contentContainer}>
                      <TextDefault bold H5 textColor={tokens.colors.danger}>
                        {t('Logout')}
                      </TextDefault>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </ScrollView>

          <Modal
            visible={deleteModalVisible}
            onRequestClose={() => {
              setDeleteModalVisible(false)
            }}
          >
            <View style={styles().centeredView}>
              <View style={styles(currentTheme).modalView}>
                <View
                  style={{
                    flexDirection: 'row',
                    gap: 24,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: scale(10)
                  }}
                >
                  <TextDefault bolder H3 textColor={currentTheme.newFontcolor} isRTL>
                    {t('DeleteConfirmation')}
                  </TextDefault>
                  <Feather name='x-circle' size={24} color={currentTheme.newFontcolor} onPress={() => setDeleteModalVisible(!deleteModalVisible)} />
                </View>
                <TextDefault H5 textColor={currentTheme.newFontcolor} isRTL>
                  {t('permanentDeleteMessage')}
                </TextDefault>
                <TouchableOpacity style={[styles(currentTheme).btn, styles().btnDelete, { opacity: deactivateLoading ? 0.5 : 1 }]} onPress={deactivatewithemail} disabled={deactivateLoading}>
                  {deactivateLoading
                    ? (
                    <Spinner backColor='transparent' size='small' />
                      )
                    : (
                    <TextDefault bolder H4 textColor={currentTheme.white}>
                      {t('yesSure')}
                    </TextDefault>
                      )}
                </TouchableOpacity>
                <TouchableOpacity style={[styles(currentTheme).btn, styles().btnCancel]} onPress={() => setDeleteModalVisible(false)} disabled={deactivateLoading}>
                  <TextDefault bolder H4 textColor={currentTheme.black}>
                    {t('noDelete')}
                  </TextDefault>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          <LogoutModal visible={modalVisible} onCancel={handleCancel} onLogout={handleLogout} showCrossButton />
          <LanguageModal currentTheme={currentTheme} modalVisible={lngModalVisible} setModalVisible={setLngModalVisible} setselectedLanguage={setselectedLanguage} showCrossButton />
        </KeyboardAvoidingView>
      </View>
    </>
  )
}

export default Account
