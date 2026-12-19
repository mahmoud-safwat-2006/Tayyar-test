import React, { useContext } from 'react'
import { Linking, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'

import ThemeContext from '../../../ui/ThemeContext/ThemeContext'
import { theme } from '../../../utils/themeColors'
import {
  SecuritySettingsHeader,
  SettingsMenuItem
} from '../../components/SecuritySettings'

import styles from './styles'

const LANGUAGES = [
  { code: 'en', name: 'English', subtitle: 'English' },
  { code: 'ar', name: 'العربية', subtitle: 'Arabic' }
]

const SecuritySettings = () => {
  const navigation = useNavigation()
  const { t, i18n } = useTranslation()
  const themeContext = useContext(ThemeContext)
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }

  const getCurrentLanguageName = () => {
    const lang = LANGUAGES.find((l) => l.code === i18n.language)
    return lang?.name || 'English'
  }

  const menuItems = [
    {
      id: 'password',
      title: t('password', { defaultValue: 'Password' }),
      onPress: () => navigation.navigate('ChangePassword')
    },
    {
      id: 'language',
      title: t('language', { defaultValue: 'Language' }),
      subtitle: getCurrentLanguageName(),
      onPress: () => navigation.navigate('LanguageSelection')
    },
    {
      id: 'terms',
      title: t('temrConditions'),
      onPress: () => Linking.openURL('https://multivendor.tayyar.com/terms').catch(() => {})
    },
    {
      id: 'privacy',
      title: t('privacyPolicy'),
      onPress: () => Linking.openURL('https://multivendor.tayyar.com/privacy').catch(() => {})
    }
  ]

  return (
    <SafeAreaView style={styles(currentTheme).container}>
      <SecuritySettingsHeader
        currentTheme={currentTheme}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles(currentTheme).scrollView}
        contentContainerStyle={styles(currentTheme).scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles(currentTheme).menuContainer}>
          {menuItems.map((item, index) => (
            <View key={item.id}>
              <SettingsMenuItem
                title={item.title}
                subtitle={item.subtitle}
                onPress={item.onPress}
                currentTheme={currentTheme}
              />
              {index < menuItems.length - 1 && (
                <View style={styles(currentTheme).separator} />
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default SecuritySettings
