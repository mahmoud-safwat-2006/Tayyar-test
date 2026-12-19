import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import AsyncStorage from '@react-native-async-storage/async-storage'

import { en } from './translations/en'
import { ar } from './translations/ar'
import { supportTranslations } from './translations/support'

const withSupportTranslations = (language, translations) => ({
  ...translations,
  ...(supportTranslations?.[language] || {})
})

export const languageResources = {
  en: { translation: withSupportTranslations('en', en) },
  ar: { translation: withSupportTranslations('ar', ar) }
}

i18next.use(initReactI18next).init({
  compatibilityJSON: 'v3',
  lng: 'en',
  fallbackLng: 'en',
  resources: languageResources,
  interpolation: {
    escapeValue: false
  }
})

const detectAndSetLanguage = async() => {
  try {
    const storedLanguage = await AsyncStorage.getItem('tayyar-language')
    const availableLanguages = Object.keys(languageResources)

    const languageToUse =
      storedLanguage && availableLanguages.includes(storedLanguage)
        ? storedLanguage
        : 'en'

    if (i18next.language !== languageToUse) {
      await i18next.changeLanguage(languageToUse)
    }
  } catch (error) {
    console.error('Error detecting or setting language:', error)
  }
}

detectAndSetLanguage()

export default i18next
