import React, { useCallback, useContext, useState, useEffect } from 'react'
import {
  View,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import { Ionicons, Entypo } from '@expo/vector-icons'
import CountryPicker from 'react-native-country-picker-modal'
import UserContext from '../../../context/User'
import ThemeContext from '../../../ui/ThemeContext/ThemeContext'
import { theme } from '../../../utils/themeColors'
import TextDefault from '../../../components/Text/TextDefault/TextDefault'
import PhoneNumberInput from '../../../components/PhoneNumberInput'
import { ScreenHeader } from '../../components/Common'
import Spinner from '../../../components/Spinner/Spinner'
import { getPhoneExample, isValidPhoneNumber, toE164 } from '../../../utils/phone'

import styles from './styles'

const COUNTRY_PREFIXES = [
  { prefix: '966', cca2: 'SA' },
  { prefix: '971', cca2: 'AE' },
  { prefix: '20', cca2: 'EG' },
  { prefix: '44', cca2: 'GB' },
  { prefix: '91', cca2: 'IN' },
  { prefix: '1', cca2: 'US', exactLength: 11 }
]

const EditPhone = () => {
  const navigation = useNavigation()
  const route = useRoute()
  const { t, i18n } = useTranslation()
  const { profile } = useContext(UserContext)
  const themeContext = useContext(ThemeContext)
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }

  const initialPhone = route?.params?.phone || profile?.phone || ''

  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [showCountryPicker, setShowCountryPicker] = useState(false)
  const [country, setCountry] = useState({ cca2: 'EG', callingCode: ['20'] })
  const [countryCode, setCountryCode] = useState('EG')
  const [isProcessing, setIsProcessing] = useState(false)

  // Parse initial phone number to extract country code and national number
  useEffect(() => {
    if (!initialPhone) return

    const trimmed = String(initialPhone).trim()
    const cleanPhone = trimmed.replace(/[\s+]/g, '')
    const matched = COUNTRY_PREFIXES.find((item) =>
      item.exactLength
        ? cleanPhone.startsWith(item.prefix) && cleanPhone.length === item.exactLength
        : cleanPhone.startsWith(item.prefix)
    )

    if (matched) {
      setPhone(cleanPhone.substring(matched.prefix.length))
      setCountry({ cca2: matched.cca2, callingCode: [matched.prefix] })
      setCountryCode(matched.cca2)
    } else {
      setPhone(cleanPhone)
    }
  }, [initialPhone])

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'android') {
        StatusBar.setBackgroundColor(currentTheme.themeBackground)
      }
      StatusBar.setBarStyle(
        themeContext?.ThemeValue === 'Dark' ? 'light-content' : 'dark-content'
      )
    }, [currentTheme.themeBackground, themeContext?.ThemeValue])
  )

  const onCountrySelect = (selectedCountry) => {
    if (!selectedCountry) return
    setCountry(selectedCountry)
    setCountryCode(selectedCountry.cca2)
    setPhoneError('')
  }

  const validatePhone = () => {
    setPhoneError('')
    const trimmedPhone = phone.trim()

    if (!trimmedPhone) {
      setPhoneError(t('mobileErr1', { defaultValue: 'Phone number is required' }))
      return false
    }

    if (!isValidPhoneNumber(trimmedPhone, countryCode)) {
      const example = getPhoneExample(countryCode)
      setPhoneError(
        example
          ? t('mobileErrFormat', { example })
          : t('mobileErr2', { defaultValue: 'Invalid Phone number' })
      )
      return false
    }

    return true
  }

  const handleUpdate = () => {
    if (!validatePhone() || isProcessing) return

    const fullPhoneNumber = toE164(phone.trim(), countryCode)
    if (!fullPhoneNumber) {
      setPhoneError(t('mobileErr2', { defaultValue: 'Invalid Phone number' }))
      return
    }

    setIsProcessing(true)
    navigation.navigate('PhoneOtp', {
      phone: fullPhoneNumber,
      name: profile?.name,
      prevScreen: 'AccountDetails'
    })
    setIsProcessing(false)
  }

  const callingCode = country?.callingCode?.[0] ?? ''
  const trimmedPhone = phone.trim()
  const formattedCurrent = trimmedPhone ? toE164(trimmedPhone, countryCode) : ''
  const formattedInitial = initialPhone ? toE164(initialPhone, countryCode) : ''
  const isChanged = trimmedPhone !== '' && formattedCurrent !== formattedInitial

  return (
    <SafeAreaView style={styles(currentTheme).container}>
      <ScreenHeader
        currentTheme={currentTheme}
        onBack={() => navigation.goBack()}
        title={t('phoneNumber', { defaultValue: 'Phone number' })}
        subtitle={t('verification_code_msg', {
          defaultValue: 'Update your phone number. You will need to verify it after updating.'
        })}
      />

      <ScrollView
        style={styles(currentTheme).scrollView}
        contentContainerStyle={styles(currentTheme).scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps='handled'
      >
        <View style={styles(currentTheme).contentContainer}>
          <View style={styles(currentTheme).inputContainer}>
            <TextDefault
              H5
              textColor={currentTheme.fontMainColor}
              style={styles(currentTheme).inputLabel}
              bold
            >
              {t('phoneNumber', { defaultValue: 'Phone number' })}
            </TextDefault>
            <View
              style={[
                styles(currentTheme).phoneInputContainer,
                Boolean(phoneError) && styles(currentTheme).errorInput
              ]}
            >
              <TouchableOpacity
                style={styles(currentTheme).countryCodeContainer}
                onPress={() => setShowCountryPicker(true)}
                activeOpacity={0.7}
              >
                <View style={styles(currentTheme).countryCodeInner}>
                  <TextDefault
                    H5
                    textColor={currentTheme.fontMainColor}
                    style={styles(currentTheme).countryCodeText}
                  >
                    {callingCode ? `+${callingCode}` : ''}
                  </TextDefault>
                  <Entypo
                    name='chevron-small-down'
                    size={22}
                    color={currentTheme.fontSecondColor}
                  />
                </View>
              </TouchableOpacity>
              <PhoneNumberInput
                setError={setPhoneError}
                placeholder={t('phoneNumber', { defaultValue: 'Enter phone number' })}
                placeholderTextColor={currentTheme.fontSecondColor}
                style={styles(currentTheme).phoneField}
                region={countryCode}
                countryCode={callingCode}
                value={phone}
                onChange={(e) => setPhone(e)}
              />
            </View>
            {Boolean(phoneError) && (
              <TextDefault
                style={styles(currentTheme).errorText}
                textColor={currentTheme.red600}
              >
                {phoneError}
              </TextDefault>
            )}
          </View>

          <View style={styles(currentTheme).infoContainer}>
            <Ionicons
              name='information-circle-outline'
              size={20}
              color={currentTheme.fontSecondColor}
            />
            <TextDefault
              textColor={currentTheme.fontSecondColor}
              style={styles(currentTheme).infoText}
            >
              {t('verification_code_msg', {
                defaultValue: 'We will send a verification code to this number.'
              })}
            </TextDefault>
          </View>
        </View>
      </ScrollView>

      <CountryPicker
        visible={showCountryPicker}
        withFilter
        withFlag
        withAlphaFilter
        withCallingCode
        withEmoji
        onClose={() => setShowCountryPicker(false)}
        onSelect={(selectedCountry) => {
          onCountrySelect(selectedCountry)
          setShowCountryPicker(false)
        }}
        countryCode={countryCode}
        containerButtonStyle={{ display: 'none' }}
        theme={{
          backgroundColor: currentTheme.themeBackground,
          primaryColor: currentTheme.fontMainColor,
          primaryColorVariant: currentTheme.fontSecondColor,
          onBackgroundTextColor: currentTheme.fontMainColor
        }}
      />

      <View style={styles(currentTheme).footer}>
        <TouchableOpacity
          style={[
            styles(currentTheme).updateButton,
            (!isChanged || isProcessing) && styles(currentTheme).updateButtonDisabled
          ]}
          onPress={handleUpdate}
          disabled={!isChanged || isProcessing}
          activeOpacity={0.7}
        >
          {isProcessing
            ? (
            <Spinner
              size='small'
              backColor='transparent'
              spinnerColor={!isChanged || isProcessing ? currentTheme.fontMainColor : '#FFFFFF'}
            />
              )
            : (
            <TextDefault
              H4
              bolder
              textColor={!isChanged || isProcessing ? currentTheme.fontSecondColor : '#FFFFFF'}
            >
              {t('update', { defaultValue: 'Update' })}
            </TextDefault>
              )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

export default EditPhone
