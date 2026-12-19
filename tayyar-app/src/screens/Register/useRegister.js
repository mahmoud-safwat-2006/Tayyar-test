import { useState, useContext } from 'react'
import { Alert } from 'react-native'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import { emailRegex, passRegex, nameRegex } from '../../utils/regex'
import { isValidPhoneNumber, getPhoneExample, toE164 } from '../../utils/phone'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import gql from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { phoneExist } from '../../apollo/mutations'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import { useCountryFromIP } from '../../utils/useCountryFromIP'
import { useAppMode } from '../../mode/AppModeContext'
import { APP_MODES } from '../../mode/constants'
import { PHONE_EXIST_SINGLE_VENDOR } from '../../singlevendor/apollo/mutations'

const PHONE = gql`
  ${phoneExist}
`

const useRegister = () => {
  const navigation = useNavigation()
  const { mode } = useAppMode()
  const { t, i18n } = useTranslation()
  const route = useRoute()
  const [firstname, setFirstname] = useState('')
  const [lastname, setLastname] = useState('')
  const [email, setEmail] = useState(route?.params?.email || '')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(true)
  const [firstnameError, setFirstnameError] = useState(null)
  const [lastnameError, setLastnameError] = useState(null)
  const [emailError, setEmailError] = useState(null)
  const [passwordError, setPasswordError] = useState(null)
  const [phoneError, setPhoneError] = useState(null)

  const {
    country,
    setCountry,
    currentCountry: countryCode,
    setCurrentCountry: setCountryCode,
    isLoading: isCountryLoading
  } = useCountryFromIP()

  const phoneExistDocument =
    mode === APP_MODES.SINGLE ? PHONE_EXIST_SINGLE_VENDOR : PHONE

  const [checkPhoneExist, { loading }] = useMutation(phoneExistDocument, {
    onCompleted,
    onError
  })

  const onCountrySelect = (selectedCountry) => {
    if (!selectedCountry) return
    setCountryCode(selectedCountry.cca2)
    setCountry(selectedCountry)
    setPhoneError(null)
  }

  const handleSetEmail = (value) => {
    setEmail(value)
    if (emailError) setEmailError(null)
  }

  const handleSetFirstname = (value) => {
    setFirstname(value)
    if (firstnameError) setFirstnameError(null)
  }

  const handleSetLastname = (value) => {
    setLastname(value)
    if (lastnameError) setLastnameError(null)
  }

  const handleSetPassword = (value) => {
    setPassword(value)
    if (passwordError) setPasswordError(null)
  }

  const themeContext = useContext(ThemeContext)
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }

  function getActiveRegion() {
    return country?.cca2 || countryCode || 'EG'
  }

  function validateCredentials() {
    let result = true
    const trimmedEmail = (email || '').trim()
    const trimmedFirstname = (firstname || '').trim()
    const trimmedLastname = (lastname || '').trim()
    const trimmedPhone = (phone || '').trim()
    const region = getActiveRegion()

    setEmailError(null)
    setPasswordError(null)
    setPhoneError(null)
    setFirstnameError(null)
    setLastnameError(null)

    if (!trimmedEmail) {
      setEmailError(t('emailErr1'))
      result = false
    } else if (!emailRegex.test(trimmedEmail)) {
      setEmailError(t('emailErr2'))
      result = false
    }

    if (!password) {
      setPasswordError(t('passErr1'))
      result = false
    } else if (!passRegex.test(password)) {
      setPasswordError(t('passErr2'))
      result = false
    }

    if (!trimmedPhone) {
      setPhoneError(t('mobileErr1'))
      result = false
    } else if (!isValidPhoneNumber(trimmedPhone, region)) {
      const example = getPhoneExample(region)
      setPhoneError(example ? t('mobileErrFormat', { example }) : t('mobileErr2'))
      result = false
    }

    if (!trimmedFirstname) {
      setFirstnameError(t('firstnameErr1'))
      result = false
    } else if (!nameRegex.test(trimmedFirstname)) {
      setFirstnameError(t('firstnameErr2'))
      result = false
    }

    if (!trimmedLastname) {
      setLastnameError(t('lastnameErr1'))
      result = false
    } else if (!nameRegex.test(trimmedLastname)) {
      setLastnameError(t('lastnameErr2'))
      result = false
    }

    return result
  }

  function registerAction() {
    if (loading) return
    if (!validateCredentials()) return

    const formattedPhone = toE164((phone || '').trim(), getActiveRegion())
    if (!formattedPhone) {
      setPhoneError(t('mobileErr2'))
      return
    }

    checkPhoneExist({
      variables: { phone: formattedPhone }
    })
  }

  function onCompleted(data) {
    const phoneAlreadyExists = Boolean(data?.phoneExist)
    if (__DEV__) console.log('phoneExist', phoneAlreadyExists)

    const userPayload = {
      phone: toE164((phone || '').trim(), getActiveRegion()),
      email: (email || '').toLowerCase().trim(),
      password,
      name: `${firstname.trim()} ${lastname.trim()}`.trim()
    }

    if (phoneAlreadyExists) {
      Alert.alert(
        '',
        t('AlreadyExsistsAlert'),
        [
          {
            text: t('close'),
            onPress: () => {},
            style: 'cancel'
          },
          {
            text: t('Confirm'),
            onPress: () => {
              navigation.navigate('EmailOtp', {
                user: userPayload,
                isPhoneExists: true
              })
            }
          }
        ],
        { cancelable: true }
      )
    } else {
      navigation.navigate('EmailOtp', {
        user: userPayload
      })
    }
  }

  function onError(error) {
    const message =
      error?.graphQLErrors?.[0]?.message ||
      error?.networkError?.result?.errors?.[0]?.message ||
      error?.networkError?.message ||
      t('phoneCheckingError')

    FlashMessage({ message })
  }

  return {
    email,
    setEmail: handleSetEmail,
    emailError,
    isEmailLocked: Boolean(route?.params?.email),
    firstname,
    setFirstname: handleSetFirstname,
    firstnameError,
    lastname,
    setLastname: handleSetLastname,
    lastnameError,
    password,
    setPassword: handleSetPassword,
    passwordError,
    phone,
    setPhone,
    phoneError,
    showPassword,
    setShowPassword,
    country,
    countryCode,
    registerAction,
    onCountrySelect,
    themeContext,
    currentTheme,
    setPhoneError,
    isCountryLoading,
    loading
  }
}

export default useRegister
