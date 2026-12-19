import React, { useEffect, useState, useContext } from 'react'
import {
  View,
  Modal,
  Button,
  Linking,
  Platform
} from 'react-native'
import * as Application from 'expo-application'
import Constants from 'expo-constants'
import { gql, useQuery } from '@apollo/client'
import { getVersions } from '../../apollo/queries'
import { useTranslation } from 'react-i18next'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import styles from './styles'
import TextDefault from '../Text/TextDefault/TextDefault'

const VERSIONS = gql`
  ${getVersions}
`

const DEFAULT_ANDROID_PACKAGE = 'com.tayyar.eg.customer'
const DEFAULT_IOS_STORE_URL = 'https://apps.apple.com/eg'

const parseVersionParts = (version) => {
  if (typeof version !== 'string' || !version.trim()) return null
  return version
    .trim()
    .split('.')
    .map((part) => {
      const numeric = parseInt(part, 10)
      return Number.isFinite(numeric) ? numeric : 0
    })
}

const compareVersions = (version1, version2) => {
  const v1Parts = parseVersionParts(version1)
  const v2Parts = parseVersionParts(version2)
  if (!v1Parts || !v2Parts) return 0

  const length = Math.max(v1Parts.length, v2Parts.length)
  for (let i = 0; i < length; i++) {
    const v1 = v1Parts[i] || 0
    const v2 = v2Parts[i] || 0

    if (v1 > v2) return 1
    if (v1 < v2) return -1
  }

  return 0
}

const ForceUpdate = () => {
  const [isUpdateModalVisible, setIsUpdateModalVisible] = useState(false)
  const [currentVersion, setCurrentVersion] = useState(null)
  const { data } = useQuery(VERSIONS)
  const { t } = useTranslation()
  const themeContext = useContext(ThemeContext)
  const currentTheme = theme[themeContext?.ThemeValue] || theme.Pink

  useEffect(() => {
    const appVersion =
      Application.nativeApplicationVersion ||
      Constants.expoConfig?.version ||
      null
    setCurrentVersion(appVersion)
  }, [])

  useEffect(() => {
    const customerAppVersion = data?.getVersions?.customerAppVersion
    if (!customerAppVersion || !currentVersion) return

    const latestVersion =
      Platform.OS === 'ios'
        ? customerAppVersion.ios
        : customerAppVersion.android

    if (latestVersion && compareVersions(currentVersion, latestVersion) < 0) {
      setIsUpdateModalVisible(true)
    }
  }, [data, currentVersion])

  const handleUpdate = async() => {
    try {
      const androidPackage = Application.applicationId || DEFAULT_ANDROID_PACKAGE
      const iosUrl =
        process.env.EXPO_PUBLIC_IOS_APP_STORE_URL ||
        Constants.expoConfig?.extra?.iosAppStoreUrl ||
        DEFAULT_IOS_STORE_URL

      const storeUrl =
        Platform.OS === 'ios'
          ? iosUrl
          : `https://play.google.com/store/apps/details?id=${encodeURIComponent(androidPackage)}`

      await Linking.openURL(storeUrl)
    } catch (err) {
      if (__DEV__) console.warn('Error opening store URL:', err)
    }
  }

  if (!isUpdateModalVisible) return null

  return (
    <Modal
      visible={isUpdateModalVisible}
      transparent
      animationType='fade'
      onRequestClose={() => {}}
    >
      <View style={styles().modalContainer}>
        <View style={styles(currentTheme).modalContent}>
          <TextDefault
            bold
            textColor={currentTheme.fontMainColor}
            style={styles(currentTheme).title}
          >
            {t('UpdateAvailable')}
          </TextDefault>
          <TextDefault
            textColor={currentTheme.fontSecondColor || currentTheme.fontMainColor}
            style={styles(currentTheme).message}
          >
            {t('UpdateAvailableText')}
          </TextDefault>
          <Button title={t('UpdateNow')} onPress={handleUpdate} />
        </View>
      </View>
    </Modal>
  )
}

export default ForceUpdate
