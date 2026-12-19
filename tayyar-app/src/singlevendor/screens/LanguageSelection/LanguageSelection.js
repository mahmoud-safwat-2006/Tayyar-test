import React, { useContext, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import AsyncStorage from '@react-native-async-storage/async-storage'

import ThemeContext from '../../../ui/ThemeContext/ThemeContext'
import { theme } from '../../../utils/themeColors'
import {
  LanguageHeader,
  LanguageItem
} from '../../components/LanguageSelection'

import styles from './styles'

const LANGUAGES = [
  { code: 'en', name: 'English', subtitle: 'English' },
  { code: 'ar', name: 'العربية', subtitle: 'Arabic' }
]

const LanguageSelection = () => {
  const navigation = useNavigation()
  const { i18n } = useTranslation()
  const themeContext = useContext(ThemeContext)
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }

  const initialLang = LANGUAGES.some((l) => l.code === i18n.language)
    ? i18n.language
    : 'en'
  const [selectedLanguage, setSelectedLanguage] = useState(initialLang)

  const handleLanguageSelect = async(languageCode, languageName) => {
    try {
      setSelectedLanguage(languageCode)
      await AsyncStorage.setItem('tayyar-language', languageCode)
      await AsyncStorage.setItem('tayyar-language-name', languageName)
      await i18n.changeLanguage(languageCode)
    } catch (error) {
      if (__DEV__) console.warn('[LanguageSelection] failed:', error)
    }
  }

  const getCurrentLanguageName = () => {
    const lang = LANGUAGES.find((l) => l.code === selectedLanguage)
    return lang?.name || 'English'
  }

  return (
    <SafeAreaView style={styles(currentTheme).container}>
      <LanguageHeader
        currentTheme={currentTheme}
        onBack={() => navigation.goBack()}
        currentLanguage={getCurrentLanguageName()}
      />

      <ScrollView
        style={styles(currentTheme).scrollView}
        contentContainerStyle={styles(currentTheme).scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles(currentTheme).listContainer}>
          {LANGUAGES.map((language) => (
            <LanguageItem
              key={language.code}
              name={language.name}
              subtitle={language.subtitle}
              isSelected={selectedLanguage === language.code}
              onPress={() => handleLanguageSelect(language.code, language.name)}
              currentTheme={currentTheme}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default LanguageSelection
