import { useState, useContext, useRef, useEffect } from 'react'
import * as Device from 'expo-device'
import Constants from 'expo-constants'
import { useMutation } from '@apollo/client'
import gql from 'graphql-tag'
import { login, emailExist } from '../../apollo/mutations'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import * as Notifications from 'expo-notifications'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import analytics from '../../utils/analytics'
import AuthContext from '../../context/Auth'
import { useNavigation } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import { useAppMode } from '../../mode/AppModeContext'
import { getModeHomeRoute } from '../../mode/navigation'
import { APP_MODES } from '../../mode/constants'
import {
  EMAIL_EXIST_SINGLE_VENDOR,
  LOGIN_SINGLE_VENDOR
} from '../../singlevendor/apollo/mutations'

const LOGIN = gql`
  ${login}
`
const EMAIL = gql`
  ${emailExist}
`

const singleVendorDemoCredentials = {
  email: Constants.expoConfig?.extra?.singleVendorCustomerDemoEmail ?? '',
  password: Constants.expoConfig?.extra?.singleVendorCustomerDemoPassword ?? ''
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const useLogin = () => {
  const { t, i18n } = useTranslation()
  const Analytics = analytics()

  const navigation = useNavigation()
  const { mode } = useAppMode()
  const loginDocument =
    mode === APP_MODES.SINGLE ? LOGIN_SINGLE_VENDOR : LOGIN
  const emailExistDocument =
    mode === APP_MODES.SINGLE ? EMAIL_EXIST_SINGLE_VENDOR : EMAIL
  const initialEmail =
    mode === APP_MODES.SINGLE ? singleVendorDemoCredentials.email : ''
  const [email, setEmail] = useState(initialEmail)
  const emailRef = useRef(initialEmail)
  const [password, setPassword] = useState(
    mode === APP_MODES.SINGLE
      ? singleVendorDemoCredentials.password
      : ''
  )
  const [showPassword, setShowPassword] = useState(true)
  const [emailError, setEmailError] = useState(null)
  const [passwordError, setPasswordError] = useState(null)
  const [registeredEmail, setRegisteredEmail] = useState(false)
  const themeContext = useContext(ThemeContext)
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }
  const { setTokenAsync } = useContext(AuthContext)

  const [EmailExist, { loading }] = useMutation(emailExistDocument, {
    onCompleted,
    onError
  })

  const [LoginMutation, { loading: loginLoading }] = useMutation(loginDocument, {
    onCompleted: onLoginCompleted,
    onError: onLoginError
  })

  // Update both state and ref
  const handleSetEmail = (newEmail) => {
    setEmail(newEmail)
    emailRef.current = newEmail
    if (emailError) {
      setEmailError(null)
    }
  }

  const handleSetPassword = (newPassword) => {
    setPassword(newPassword)
    if (passwordError) {
      setPasswordError(null)
    }
  }

  // Reset password when registeredEmail becomes true
  useEffect(() => {
    if (registeredEmail) {
      if (
        mode === APP_MODES.SINGLE &&
        singleVendorDemoCredentials.email &&
        emailRef.current === singleVendorDemoCredentials.email
      ) {
        setPassword(singleVendorDemoCredentials.password)
      } else {
        setPassword('')
      }
    }
  }, [mode, registeredEmail])

  function validateCredentials(targetPassword = password) {
    let result = true
    const trimmedEmail = (emailRef.current || email || '').trim()
    setEmailError(null)
    setPasswordError(null)

    if (!trimmedEmail) {
      setEmailError(t('emailErr1'))
      result = false
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError(t('emailErr2'))
      result = false
    }

    if (!targetPassword && registeredEmail) {
      setPasswordError(t('passErr1'))
      result = false
    }
    return result
  }

  function onCompleted(data) {
    if (validateCredentials()) {
      if (data?.emailExist) {
        setRegisteredEmail(true)
      } else {
        navigation.navigate('Register', {
          email: (emailRef.current || email || '').trim()
        })
      }
    }
  }

  function onError(error) {
    const message =
      error?.graphQLErrors?.[0]?.message ||
      error?.networkError?.result?.errors?.[0]?.message ||
      error?.networkError?.message ||
      t('mailCheckingError')

    FlashMessage({ message })
  }

  async function onLoginCompleted(data) {
    const loginPayload = data?.login
    if (loginPayload?.isActive === false) {
      FlashMessage({ message: t('accountDeactivated') })
      return
    }

    if (!loginPayload?.token) {
      FlashMessage({ message: t('errorInLoginError') })
      return
    }

    try {
      await setTokenAsync(loginPayload.token)

      try {
        await Analytics.identify(
          { userId: loginPayload.userId },
          loginPayload.userId
        )
        await Analytics.track(Analytics.events.USER_LOGGED_IN, {
          userId: loginPayload.userId,
          name: loginPayload.name,
          email: loginPayload.email
        })
      } catch (analyticsError) {
        if (__DEV__) console.warn('[useLogin] analytics failed:', analyticsError)
      }

      navigation.reset({
        index: 0,
        routes: [getModeHomeRoute(mode)]
      })
    } catch (e) {
      if (__DEV__) console.warn('[useLogin] login completion failed:', e)
      FlashMessage({ message: t('errorInLoginError') })
    }
  }

  function onLoginError(error) {
    const message =
      error?.graphQLErrors?.[0]?.message ||
      error?.networkError?.result?.errors?.[0]?.message ||
      error?.networkError?.message ||
      t('errorInLoginError')

    FlashMessage({ message })
  }

  async function loginAction(targetEmail = emailRef.current, targetPassword = password) {
    try {
      if (!validateCredentials(targetPassword)) return

      let notificationToken = null
      try {
        if (Device.isDevice) {
          const { status: existingStatus } = await Notifications.getPermissionsAsync()
          if (existingStatus === 'granted') {
            const projectId = Constants.expoConfig?.extra?.eas?.projectId
            const tokenResponse = await Notifications.getExpoPushTokenAsync(
              projectId ? { projectId } : undefined
            )
            notificationToken = tokenResponse?.data ?? null
          }
        }
      } catch (_error) {
        FlashMessage({
          message: t('errorWhileGettingNotificationToken')
        })
      }

      await LoginMutation({
        variables: {
          email: (targetEmail || '').trim(),
          password: targetPassword,
          type: 'default',
          notificationToken
        }
      })
    } catch (_error) {
      FlashMessage({
        message: t('errorWhileLogging')
      })
    }
  }

  function checkEmailExist() {
    if (validateCredentials()) {
      EmailExist({
        variables: { email: (emailRef.current || email || '').trim() }
      })
    }
  }

  function onBackButtonPressAndroid() {
    navigation.navigate({
      ...getModeHomeRoute(mode),
      merge: true
    })
    return true
  }

  return {
    email,
    password,
    setPassword: handleSetPassword,
    showPassword,
    setShowPassword,
    emailError,
    passwordError,
    registeredEmail,
    currentTheme,
    loading,
    loginLoading,
    loginAction,
    checkEmailExist,
    onBackButtonPressAndroid,
    emailRef,
    themeContext,
    handleSetEmail
  }
}
