import { useState, useContext } from 'react'
import { useMutation } from '@apollo/client'
import gql from 'graphql-tag'
import { updateUser } from '../../apollo/mutations'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import { useNavigation, useRoute } from '@react-navigation/native'
import UserContext from '../../context/User'
import ConfigurationContext from '../../context/Configuration'
import { useTranslation } from 'react-i18next'
import { useCountryFromIP } from '../../utils/useCountryFromIP'
import { getPhoneExample, isValidPhoneNumber, toE164 } from '../../utils/phone'
import { useAppMode } from '../../mode/AppModeContext'
import { getModeProfileTabRoute } from '../../mode/navigation'
import AuthContext from '../../context/Auth'

const UPDATEUSER = gql`
  ${updateUser}
`

const useRegister = () => {
  const { t, i18n } = useTranslation()
  const navigation = useNavigation()
  const { mode } = useAppMode()
  const route = useRoute()
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState(null)
  const configuration = useContext(ConfigurationContext)
  const { name, screen, prevScreen } = route?.params || {}

  const {
    country,
    setCountry,
    currentCountry: countryCode,
    setCurrentCountry: setCountryCode,
    isLoading: isCountryLoading
  } = useCountryFromIP()

  const onCountrySelect = (selectedCountry) => {
    if (!selectedCountry) return
    setCountryCode(selectedCountry.cca2)
    setCountry(selectedCountry)
    setPhoneError(null)
  }

  const { token } = useContext(AuthContext)
  const {
    profile,
    refetchProfile,
    loadingProfile
  } = useContext(UserContext)
  const themeContext = useContext(ThemeContext)
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }

  const [mutate, { loading }] = useMutation(UPDATEUSER, {
    onCompleted,
    onError
  })

  function getActiveRegion() {
    return country?.cca2 || countryCode || 'EG'
  }

  function validateCredentials() {
    const trimmedPhone = phone?.trim?.() || ''
    const region = getActiveRegion()
    setPhoneError(null)

    if (!trimmedPhone) {
      setPhoneError(t('mobileErr1'))
      return false
    }

    if (!isValidPhoneNumber(trimmedPhone, region)) {
      const example = getPhoneExample(region)
      setPhoneError(example ? t('mobileErrFormat', { example }) : t('mobileErr2'))
      return false
    }

    return true
  }

  async function onCompleted() {
    try {
      await refetchProfile?.()
    } catch (_error) {
      // Navigation should still continue even if background profile refresh fails.
    }
    const profileRoute = getModeProfileTabRoute(mode)
    navigation.navigate(profileRoute.name, profileRoute.params)
  }

  function onError(error) {
    const message =
      error?.graphQLErrors?.[0]?.message ||
      error?.networkError?.result?.errors?.[0]?.message ||
      error?.networkError?.message ||
      t('somethingWentWrong')

    FlashMessage({ message })
  }

  async function mutateRegister(formattedPhone) {
    try {
      await mutate({
        variables: {
          name: profile?.name?.trim() || name?.trim() || '',
          phone: formattedPhone,
          phoneIsVerified: true
        }
      })
    } catch (_error) {
      // Apollo invokes onError for GraphQL/network failures. Keeping this
      // rejection handled prevents the button press from failing silently.
    }
  }

  function registerAction() {
    if (!validateCredentials()) return

    if (!token) {
      FlashMessage({ message: t('loginRequired') })
      navigation.navigate('CreateAccount')
      return
    }

    const trimmedPhone = phone?.trim?.() || ''
    const concatPhone = toE164(trimmedPhone, getActiveRegion())
    if (!concatPhone) {
      setPhoneError(t('mobileErr2'))
      return
    }

    if (!configuration?.twilioEnabled) {
      mutateRegister(concatPhone)
      return
    }

    navigation.navigate({
      name: 'PhoneOtp',
      merge: true,
      params: {
        name: profile?.name?.trim() || name?.trim() || '',
        phone: concatPhone,
        screen,
        prevScreen
      }
    })
  }

  return {
    phone,
    setPhone,
    phoneError,
    country,
    countryCode,
    onCountrySelect,
    themeContext,
    currentTheme,
    loading: Boolean(loading || loadingProfile),
    registerAction,
    setPhoneError,
    isCountryLoading
  }
}

export default useRegister
