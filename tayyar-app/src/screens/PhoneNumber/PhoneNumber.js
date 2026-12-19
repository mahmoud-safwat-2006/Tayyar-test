import React, { useLayoutEffect } from 'react'
import { View, TouchableOpacity, KeyboardAvoidingView, ScrollView, Platform, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Spinner from '../../components/Spinner/Spinner'
import styles from './styles'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import { alignment } from '../../utils/alignment'
import screenOptions from './screenOptions'
import CountryPicker, { DARK_THEME } from 'react-native-country-picker-modal'
import usePhoneNumber from './usePhoneNumber'
import { useTranslation } from 'react-i18next'
import { scale } from '../../utils/scaling'
import SignUpSvg from '../../assets/SVG/imageComponents/SignUpSvg'
import PhoneNumberInput from '../../components/PhoneNumberInput'

function PhoneNumber(props) {
  const {
    phone,
    setPhone,
    phoneError,
    country,
    countryCode,
    registerAction,
    onCountrySelect,
    themeContext,
    currentTheme,
    loading,
    setPhoneError,
    isCountryLoading
  } = usePhoneNumber()

  const { t } = useTranslation()
  const callingCode = country?.callingCode?.[0] ?? ''

  useLayoutEffect(() => {
    props?.navigation?.setOptions(
      screenOptions({
        iconColor: currentTheme.newIconColor,
        backColor: currentTheme.themeBackground,
        fontColor: currentTheme.newFontcolor,
        navigation: props?.navigation
      })
    )
  }, [
    props?.navigation,
    currentTheme.newIconColor,
    currentTheme.themeBackground,
    currentTheme.newFontcolor
  ])

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles().flex, { backgroundColor: currentTheme.themeBackground }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles().flex}
      >
        <ScrollView style={styles().flex} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} alwaysBounceVertical={false}>
          <View style={styles(currentTheme).mainContainer}>
            <View style={styles().subContainer}>
              <View>
                <SignUpSvg fillColor={currentTheme.svgFill} strokeColor={currentTheme.newIconColor} />
              </View>
              <View>
                <TextDefault
                  H2
                  bolder
                  textColor={currentTheme.newFontcolor}
                  style={{
                    ...alignment.MTlarge,
                    ...alignment.MBmedium
                  }}
                  isRTL
                >
                  {t('yourPhoneNumber')}
                </TextDefault>
                <TextDefault
                  H5
                  bold
                  textColor={currentTheme.fontSecondColor}
                  style={{
                    paddingBottom: scale(5)
                  }}
                  isRTL
                >
                  {t('secureAccountWithPhone')}
                </TextDefault>
              </View>
              <View style={styles().form}>
                <View style={styles(currentTheme).number}>
                  <View style={[styles(currentTheme).textField, styles().countryCode, { padding: Platform.OS === 'ios' ? scale(5) : scale(12) }]}>
                    {isCountryLoading
                      ? (
                      <ActivityIndicator size='small' color={currentTheme.newFontcolor} />
                        )
                      : (
                      <>
                        <CountryPicker
                          countryCode={countryCode}
                          onSelect={(selectedCountry) => onCountrySelect(selectedCountry)}
                          theme={themeContext?.ThemeValue === 'Dark' ? DARK_THEME : undefined}
                          withAlphaFilter
                          withFilter
                          flatListProps={{
                            ListEmptyComponent: (
                              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                                <TextDefault H4 textColor={currentTheme.newFontcolor}>
                                  {t('noResults', { defaultValue: 'No Results Found' })}
                                </TextDefault>
                              </View>
                            )
                          }}
                        />
                        <TextDefault textColor={currentTheme.newFontcolor} style={{ marginTop: Platform.OS === 'android' ? 8 : 10 }}>
                          {callingCode ? `+${callingCode}` : ''}
                        </TextDefault>
                      </>
                        )}
                  </View>
                  <View style={[styles(currentTheme).textField, styles().phoneNumber, Boolean(phoneError) && styles(currentTheme).errorInput]}>
                    <View style={styles(currentTheme).phoneField}>
                      <PhoneNumberInput
                        setError={setPhoneError}
                        placeholder={t('phoneNumber')}
                        placeholderTextColor={currentTheme.color6}
                        style={styles(currentTheme).phoneNo}
                        region={country?.cca2}
                        countryCode={callingCode}
                        value={phone}
                        onChange={(e) => setPhone(e)}
                      />
                    </View>
                  </View>
                </View>
                {Boolean(phoneError) && (
                  <View style={{ marginStart: '30%' }}>
                    <TextDefault style={styles().error} bold textColor={currentTheme.textErrorColor} isRTL>
                      {phoneError}
                    </TextDefault>
                  </View>
                )}
              </View>
            </View>
            <View style={{ width: '100%', marginBottom: 20 }}>
              <TouchableOpacity
                onPress={() => registerAction()}
                disabled={Boolean(loading)}
                activeOpacity={0.7}
                style={styles(currentTheme).btn}
              >
                {loading
                  ? (
                  <Spinner size='small' backColor='transparent' spinnerColor={currentTheme.white} />
                    )
                  : (
                  <TextDefault H4 textColor={currentTheme.color4} bold>
                    {t('textWithCodeBtn')}
                  </TextDefault>
                    )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

export default PhoneNumber
