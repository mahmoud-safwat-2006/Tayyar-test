import React, { useLayoutEffect } from 'react'
import {
  View,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  TextInput,
  ActivityIndicator
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import styles from './styles'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import { alignment } from '../../utils/alignment'
import screenOptions from './screenOptions'
import { FontAwesome } from '@expo/vector-icons'
import CountryPicker, { DARK_THEME } from 'react-native-country-picker-modal'
import useRegister from './useRegister'
import { useTranslation } from 'react-i18next'
import SignUpSvg from '../../assets/SVG/imageComponents/SignUpSvg'
import { useHeaderHeight } from '@react-navigation/elements'
import { scale } from '../../utils/scaling'
import PhoneNumberInput from '../../components/PhoneNumberInput'

function Register(props) {
  const {
    email,
    setEmail,
    emailError,
    isEmailLocked,
    firstname,
    setFirstname,
    firstnameError,
    lastname,
    setLastname,
    lastnameError,
    password,
    setPassword,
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
    isCountryLoading
  } = useRegister()

  const { t } = useTranslation()
  const headerHeight = useHeaderHeight()
  const callingCode = country?.callingCode?.[0] ?? ''

  useLayoutEffect(() => {
    props?.navigation?.setOptions(
      screenOptions({
        fontColor: currentTheme.newFontcolor,
        backColor: currentTheme.themeBackground,
        iconColor: currentTheme.newIconColor,
        navigation: props?.navigation
      })
    )
  }, [
    props?.navigation,
    currentTheme.newFontcolor,
    currentTheme.themeBackground,
    currentTheme.newIconColor
  ])

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles().flex, { backgroundColor: currentTheme.themeBackground }]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles().flex}
        keyboardVerticalOffset={headerHeight}
      >
        <ScrollView
          style={styles().flex}
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          <View style={styles(currentTheme).mainContainer}>
            <View style={styles().subContainer}>
              <View>
                <SignUpSvg
                  fillColor={currentTheme.svgFill}
                  strokeColor={currentTheme.newIconColor}
                />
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
                  {t('letsGetStarted')}
                </TextDefault>
                <TextDefault
                  H5
                  bold
                  textColor={currentTheme.fontSecondColor}
                  style={{ ...alignment.PBmedium }}
                  isRTL
                >
                  {t('createAccountFirst')}
                </TextDefault>
              </View>
              <View style={styles().form}>
                <View>
                  <TextInput
                    placeholder={t('email')}
                    style={[
                      styles(currentTheme).textField,
                      Boolean(emailError) && styles(currentTheme).errorInput
                    ]}
                    placeholderTextColor={currentTheme.fontSecondColor}
                    value={email}
                    onChangeText={(e) => setEmail(e)}
                    editable={!isEmailLocked}
                    keyboardType='email-address'
                    autoCapitalize='none'
                    autoCorrect={false}
                    autoComplete='email'
                    textContentType='emailAddress'
                  />
                  {Boolean(emailError) && (
                    <TextDefault
                      style={styles().error}
                      bold
                      textColor={currentTheme.textErrorColor}
                      isRTL
                    >
                      {emailError}
                    </TextDefault>
                  )}
                </View>
                <View>
                  <TextInput
                    placeholder={t('firstNamePH')}
                    style={[
                      styles(currentTheme).textField,
                      Boolean(firstnameError) && styles(currentTheme).errorInput
                    ]}
                    placeholderTextColor={currentTheme.fontSecondColor}
                    value={firstname}
                    onChangeText={(e) => setFirstname(e)}
                    autoCapitalize='words'
                    autoCorrect={false}
                  />
                  {Boolean(firstnameError) && (
                    <TextDefault
                      style={styles().error}
                      bold
                      textColor={currentTheme.textErrorColor}
                      isRTL
                    >
                      {firstnameError}
                    </TextDefault>
                  )}
                </View>
                <View>
                  <TextInput
                    placeholder={t('lastNamePH')}
                    style={[
                      styles(currentTheme).textField,
                      Boolean(lastnameError) && styles(currentTheme).errorInput
                    ]}
                    placeholderTextColor={currentTheme.fontSecondColor}
                    value={lastname}
                    onChangeText={(e) => setLastname(e)}
                    autoCapitalize='words'
                    autoCorrect={false}
                  />
                  {Boolean(lastnameError) && (
                    <TextDefault
                      style={styles().error}
                      bold
                      textColor={currentTheme.textErrorColor}
                      isRTL
                    >
                      {lastnameError}
                    </TextDefault>
                  )}
                </View>
                <View style={styles(currentTheme).passwordField}>
                  <TextInput
                    secureTextEntry={showPassword}
                    placeholder={t('password')}
                    style={[
                      styles(currentTheme).textField,
                      styles().passwordInput,
                      Boolean(passwordError) && styles(currentTheme).errorInput
                    ]}
                    placeholderTextColor={currentTheme.fontSecondColor}
                    value={password}
                    onChangeText={(e) => setPassword(e)}
                    autoCapitalize='none'
                    autoCorrect={false}
                    textContentType='newPassword'
                  />
                  <View>
                    <FontAwesome
                      onPress={() => setShowPassword(!showPassword)}
                      name={showPassword ? 'eye-slash' : 'eye'}
                      size={24}
                      color={currentTheme.fontFourthColor}
                      style={styles(currentTheme).eyeBtn}
                    />
                  </View>
                </View>
                {Boolean(passwordError) && (
                  <View>
                    <TextDefault
                      style={styles().error}
                      bold
                      textColor={currentTheme.textErrorColor}
                      isRTL
                    >
                      {passwordError}
                    </TextDefault>
                  </View>
                )}
                <View style={styles(currentTheme).number}>
                  <View
                    style={[
                      styles(currentTheme).textField,
                      styles(currentTheme).countryCode,
                      { padding: Platform.OS === 'ios' ? scale(5) : scale(12) }
                    ]}
                  >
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
                        <TextDefault
                          textColor={currentTheme.newFontcolor}
                          style={{ marginTop: Platform.OS === 'android' ? 7 : 10 }}
                        >
                          {callingCode ? `+${callingCode}` : ''}
                        </TextDefault>
                      </>
                        )}
                  </View>
                  <View
                    style={[
                      styles(currentTheme).textField,
                      styles(currentTheme).phoneNumber,
                      Boolean(phoneError) && styles(currentTheme).errorInput,
                      { padding: scale(0) }
                    ]}
                  >
                    <View style={styles().phoneFieldInner}>
                      <PhoneNumberInput
                        setError={setPhoneError}
                        placeholder={t('phoneNumber')}
                        placeholderTextColor={currentTheme.fontSecondColor}
                        style={styles(currentTheme).phoneField}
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
                    <TextDefault
                      style={styles(currentTheme).error}
                      bold
                      textColor={currentTheme.textErrorColor}
                      isRTL
                    >
                      {phoneError}
                    </TextDefault>
                  </View>
                )}
              </View>
            </View>
            <View style={styles().btnContainer}>
              <TouchableOpacity
                onPress={() => registerAction()}
                activeOpacity={0.7}
                style={styles(currentTheme).btn}
              >
                <TextDefault H4 textColor={currentTheme.black} bold>
                  {t('getRegistered')}
                </TextDefault>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

export default Register
