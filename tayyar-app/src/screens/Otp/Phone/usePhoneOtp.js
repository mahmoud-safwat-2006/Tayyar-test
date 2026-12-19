import { useState, useContext, useEffect, useRef, useCallback } from 'react'
import { useMutation } from '@apollo/client'
import gql from 'graphql-tag'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import { sendOtpToPhoneNumber, updateUser, VERIFY_OTP } from '../../../apollo/mutations'
import ThemeContext from '../../../ui/ThemeContext/ThemeContext'
import { theme } from '../../../utils/themeColors'
import { FlashMessage } from '../../../ui/FlashMessage/FlashMessage'
import UserContext from '../../../context/User'
import AuthContext from '../../../context/Auth'
import useEnvVars from '../../../../environment'
import ConfigurationContext from '../../../context/Configuration'
import { useAppMode } from '../../../mode/AppModeContext'
import {
  getModeHomeRoute,
  getModeProfileRoute,
  getModeProfileTabRoute
} from '../../../mode/navigation'

const SEND_OTP_TO_PHONE = gql`
  ${sendOtpToPhoneNumber}
`
const UPDATEUSER = gql`
  ${updateUser}
`

const usePhoneOtp = () => {
  const { TEST_OTP } = useEnvVars()
  const autoSubmittedRef = useRef(false)
  const demoOtp = TEST_OTP || '111111'
  const { t } = useTranslation()
  const navigation = useNavigation()
  const { mode } = useAppMode()
  const configuration = useContext(ConfigurationContext)
  const isMobileVerificationSkipped =
    Boolean(configuration?.skipMobileVerification)
  const isDemoOtpEnabled = Boolean(TEST_OTP)
  const route = useRoute()
  const [otp, setOtp] = useState('')
  const [otpError, setOtpError] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const { profile, loadingProfile } = useContext(UserContext)
  const themeContext = useContext(ThemeContext)
  const currentTheme = theme[themeContext?.ThemeValue]
  const [seconds, setSeconds] = useState(30)
  const { name, phone, screen, token, prevScreen } = route?.params || {}
  const { setTokenAsync } = useContext(AuthContext)
  const resolvedName = name ?? profile?.name ?? ''
  const resolvedPhone = phone ?? profile?.phone ?? ''

  useEffect(() => {
    let isMounted = true

    if (!token) {
      setAuthReady(true)
      return undefined
    }

    ;(async() => {
      await setTokenAsync(token)
      if (isMounted) setAuthReady(true)
    })()

    return () => {
      isMounted = false
    }
  }, [setTokenAsync, token])

  function extractErrorMessage(error) {
    return (
      error?.graphQLErrors?.[0]?.message ||
      error?.networkError?.result?.errors?.[0]?.message ||
      error?.message ||
      t('networkError')
    )
  }

  function onError(error) {
    FlashMessage({
      message: extractErrorMessage(error)
    })
  }

  function onCompleted() {
    FlashMessage({
      message: t('otpSentToPhone')
    })
  }

  function onUpdateUserError(error) {
    FlashMessage({
      message: extractErrorMessage(error)
    })
  }

  async function onUpdateUserCompleted() {
    if (token) {
      await setTokenAsync(token)
    }

    FlashMessage({
      message: t('numberVerified')
    })
    if (token) {
      navigation.reset({
        index: 0,
        routes: [getModeHomeRoute(mode)]
      })
    } else if (!profile?.name) {
      const profileRoute = getModeProfileRoute(mode, { editName: true })
      navigation.navigate(profileRoute.name, profileRoute.params)
    } else if (screen === 'Checkout') {
      navigation.navigate('Checkout')
    } else if (prevScreen === 'Account') {
      const profileTabRoute = getModeProfileTabRoute(mode)
      navigation.navigate(profileTabRoute.name, profileTabRoute.params)
    } else if (prevScreen) {
      navigation.navigate(prevScreen)
    } else {
      navigation.navigate({
        ...getModeHomeRoute(mode),
        merge: true
      })
    }
  }

  const [sendOTPToPhone, { loading }] = useMutation(SEND_OTP_TO_PHONE, {
    onCompleted,
    onError
  })

  const [verifyOTP] = useMutation(VERIFY_OTP, {
    onError
  })

  const [mutateUser, { loading: updateUserLoading }] = useMutation(UPDATEUSER, {
    onCompleted: onUpdateUserCompleted,
    onError: onUpdateUserError
  })

  const onCodeFilled = useCallback(
    async(otpCode) => {
      try {
        setOtpError(false)
        if (token && !authReady) {
          await setTokenAsync(token)
          setAuthReady(true)
        }

        if (isMobileVerificationSkipped) {
          await mutateUser({
            variables: {
              name: resolvedName,
              phone: resolvedPhone,
              phoneIsVerified: true
            }
          })
          return
        }

        const { data } = await verifyOTP({
          variables: {
            otp: otpCode,
            phone: resolvedPhone
          }
        })

        if (data?.verifyOtp) {
          await mutateUser({
            variables: {
              name: resolvedName,
              phone: resolvedPhone,
              phoneIsVerified: true
            }
          })
        } else {
          setOtpError(true)
        }
      } catch (err) {
        setOtpError(true)
      }
    },
    [
      authReady,
      isMobileVerificationSkipped,
      mutateUser,
      resolvedName,
      resolvedPhone,
      setTokenAsync,
      token,
      verifyOTP
    ]
  )

  const onSendOTPHandler = () => {
    try {
      if (!phone && !profile?.phone) {
        FlashMessage({
          message: t('mobileErr1')
        })
        return
      }

      sendOTPToPhone({ variables: { phone: phone ?? profile?.phone } })
    } catch (err) {
      FlashMessage({
        message: t('somethingWentWrong')
      })
    }
  }

  const resendOtp = () => {
    onSendOTPHandler()
    setSeconds(30)
  }

  useEffect(() => {
    const myInterval = setInterval(() => {
      if (seconds > 0) {
        setSeconds(seconds - 1)
      }
      if (seconds === 0) {
        clearInterval(myInterval)
      }
    }, 1000)
    return () => {
      clearInterval(myInterval)
    }
  }, [seconds])

  useEffect(() => {
    if (!configuration) return
    if (!isMobileVerificationSkipped && !isDemoOtpEnabled) {
      onSendOTPHandler()
    }
  }, [configuration, phone])

  useEffect(() => {
    if (!configuration) return
    if (
      (isMobileVerificationSkipped || isDemoOtpEnabled) &&
      !autoSubmittedRef.current
    ) {
      autoSubmittedRef.current = true
      setOtp(demoOtp)
      onCodeFilled(demoOtp).catch(() => {})
    }
  }, [
    authReady,
    configuration,
    demoOtp,
    isDemoOtpEnabled,
    isMobileVerificationSkipped,
    onCodeFilled
  ])

  return {
    otp,
    setOtp,
    otpError,
    seconds,
    profile,
    loading,
    updateUserLoading,
    onCodeFilled,
    resendOtp,
    currentTheme,
    themeContext,
    loadingProfile,
    demoOtp,
    isDemoOtpEnabled: isMobileVerificationSkipped || isDemoOtpEnabled
  }
}

export default usePhoneOtp
