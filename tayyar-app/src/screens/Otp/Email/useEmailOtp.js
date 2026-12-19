import { useState, useContext, useEffect, useRef, useCallback } from 'react'
import { useMutation } from '@apollo/client'
import gql from 'graphql-tag'
import Constants from 'expo-constants'
import { useNavigation, useRoute } from '@react-navigation/native'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { useTranslation } from 'react-i18next'
import { sendOtpToEmail, createUser, VERIFY_OTP } from '../../../apollo/mutations'
import ThemeContext from '../../../ui/ThemeContext/ThemeContext'
import { theme } from '../../../utils/themeColors'
import { FlashMessage } from '../../../ui/FlashMessage/FlashMessage'
import UserContext from '../../../context/User'
import AuthContext from '../../../context/Auth'
import analytics from '../../../utils/analytics'
import ConfigurationContext from '../../../context/Configuration'
import useEnvVars from '../../../../environment'

const SEND_OTP_TO_EMAIL = gql`
  ${sendOtpToEmail}
`
const CREATEUSER = gql`
  ${createUser}
`

const useEmailOtp = (isPhoneExists) => {
  const { TEST_OTP } = useEnvVars()
  const Analytics = analytics()
  const autoSubmittedRef = useRef(false)
  const demoOtp = TEST_OTP || '111111'

  const { t } = useTranslation()
  const navigation = useNavigation()
  const configuration = useContext(ConfigurationContext)
  const isEmailVerificationSkipped = Boolean(
    configuration?.skipEmailVerification
  )
  const isMobileVerificationSkipped = Boolean(
    configuration?.skipMobileVerification
  )
  const { setTokenAsync } = useContext(AuthContext)
  const route = useRoute()
  const [otp, setOtp] = useState('')
  const [otpError, setOtpError] = useState(false)
  const [seconds, setSeconds] = useState(5)
  const [user] = useState(route?.params?.user)
  const { profile } = useContext(UserContext)
  const themeContext = useContext(ThemeContext)
  const currentTheme = theme[themeContext?.ThemeValue]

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
      message: t('otpSentToEmail')
    })
  }

  function onCreateUserError(error) {
    FlashMessage({
      message: extractErrorMessage(error)
    })
  }

  async function onCreateUserCompleted(data) {
    try {
      const createdUser = data?.createUser
      FlashMessage({
        message: t('accountCreated')
      })

      if (isMobileVerificationSkipped && createdUser?.token) {
        await setTokenAsync(createdUser.token)
      }

      try {
        await Analytics.identify(
          {
            userId: createdUser?.userId
          },
          createdUser?.userId
        )
        await Analytics.track(Analytics.events.USER_CREATED_ACCOUNT, {
          userId: createdUser?.userId,
          name: createdUser?.name,
          email: createdUser?.email,
          type: 'email'
        })
      } catch (analyticsError) {
        if (__DEV__) {
          console.warn('Analytics failed after user creation:', analyticsError)
        }
      }

      if (isMobileVerificationSkipped && createdUser?.token) {
        navigation.reset({
          index: 0,
          routes: [
            {
              name: 'Main',
              params: {
                screen: 'Discovery'
              }
            }
          ]
        })
        return
      }

      navigation.navigate('PhoneOtp', {
        name: createdUser?.name,
        phone: createdUser?.phone,
        token: createdUser?.token
      })
    } catch (e) {
      if (__DEV__) {
        console.warn('onCreateUserCompleted error:', e)
      }
    }
  }

  const [sendOTPToEmail, { loading }] = useMutation(SEND_OTP_TO_EMAIL, {
    onCompleted,
    onError
  })
  const [verifyOTP] = useMutation(VERIFY_OTP, {
    onError
  })

  const [mutateUser, { loading: updateUserLoading }] = useMutation(CREATEUSER, {
    onCompleted: onCreateUserCompleted,
    onError: onCreateUserError
  })

  const mutateRegister = useCallback(async() => {
    try {
      if (!user?.email) {
        FlashMessage({ message: t('somethingWentWrong') })
        return
      }

      let notificationToken = null
      if (Device.isDevice) {
        try {
          const { status } = await Notifications.requestPermissionsAsync()
          const projectId = Constants.expoConfig?.extra?.eas?.projectId
          if (status === 'granted' && projectId) {
            notificationToken = (
              await Notifications.getExpoPushTokenAsync({ projectId })
            ).data
          }
        } catch (error) {
          if (__DEV__) {
            console.log('Error catched in notificationToken:', error)
          }
        }
      }

      await mutateUser({
        variables: {
          phone: user?.phone ?? '',
          email: user.email,
          password: user.password,
          name: user.name,
          picture: '',
          notificationToken,
          emailIsVerified: true,
          isPhoneExists: isPhoneExists || false
        }
      })
    } catch (error) {
      if (__DEV__) {
        console.log('Error catched in mutateRegister:', error)
      }
      FlashMessage({ message: t('somethingWentWrong') })
    }
  }, [isPhoneExists, mutateUser, t, user])

  const onCodeFilled = useCallback(
    async(otpCode) => {
      try {
        setOtpError(false)
        if (isEmailVerificationSkipped) {
          await mutateRegister()
          return
        }

        if (!user?.email) {
          setOtpError(true)
          return
        }

        const { data } = await verifyOTP({
          variables: { otp: otpCode, email: user.email }
        })

        if (data?.verifyOtp) {
          await mutateRegister()
        } else {
          setOtpError(true)
        }
      } catch (err) {
        setOtpError(true)
      }
    },
    [isEmailVerificationSkipped, mutateRegister, user?.email, verifyOTP]
  )

  const resendOtp = () => {
    if (!user?.email) return
    sendOTPToEmail({
      variables: { email: user.email }
    })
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
    if (!configuration || !user?.email) return
    if (!isEmailVerificationSkipped) {
      sendOTPToEmail({ variables: { email: user.email } })
    }
  }, [configuration, isEmailVerificationSkipped, sendOTPToEmail, user?.email])

  useEffect(() => {
    let timer = null
    if (!configuration) return undefined
    if (isEmailVerificationSkipped && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true
      timer = setTimeout(async() => {
        await onCodeFilled(demoOtp)
      }, 300)
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [configuration, demoOtp, onCodeFilled, isEmailVerificationSkipped])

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
    demoOtp,
    isDemoOtpEnabled: isEmailVerificationSkipped
  }
}

export default useEmailOtp
