import React, { useState, useEffect, useCallback } from 'react'
import { View, Modal, TouchableOpacity, Pressable, ScrollView, Dimensions } from 'react-native'
import * as Localization from 'expo-localization'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useTranslation } from 'react-i18next'
import { Feather } from '@expo/vector-icons'

import styles from './styles'
import TextDefault from '../Text/TextDefault/TextDefault'
import { alignment } from '../../utils/alignment'
import RadioButton from '../../ui/FdRadioBtn/RadioBtn'
import Spinner from '../Spinner/Spinner'

export const languageTypes = [
  { value: 'English', code: 'en', index: 0 },
  { value: 'العربية', code: 'ar', index: 1 }
]

const LanguageModal = ({
  modalVisible,
  setModalVisible,
  currentTheme,
  showCrossButton,
  dontClose,
  setselectedLanguage
}) => {
  const { t, i18n } = useTranslation()
  const [activeRadio, activeRadioSetter] = useState(0)
  const [loadinglang, setLoadingLang] = useState(false)

  const determineInitialLanguage = useCallback(async() => {
    try {
      const storedLanguageCode = await AsyncStorage.getItem('tayyar-language')
      const systemLanguageCode =
        Localization.getLocales?.()?.[0]?.languageCode ||
        Localization?.locale?.split('-')[0]

      const availableLanguageCodes = languageTypes.map((lang) => lang.code)

      let languageToUse = 'en'
      if (storedLanguageCode && availableLanguageCodes.includes(storedLanguageCode)) {
        languageToUse = storedLanguageCode
      } else if (i18n.language && availableLanguageCodes.includes(i18n.language)) {
        languageToUse = i18n.language
      } else if (systemLanguageCode && availableLanguageCodes.includes(systemLanguageCode)) {
        languageToUse = systemLanguageCode
      }

      const selectedLanguage =
        languageTypes.find((lang) => lang.code === languageToUse) || languageTypes[0]

      activeRadioSetter(selectedLanguage.index)
    } catch (error) {
      if (__DEV__) console.warn('Error determining initial language:', error)
    }
  }, [i18n.language])

  useEffect(() => {
    if (modalVisible) {
      determineInitialLanguage()
    }
  }, [modalVisible, determineInitialLanguage])

  async function onSelectedLanguage() {
    if (loadinglang) return
    try {
      setLoadingLang(true)
      const selected =
        languageTypes.find((lang) => lang.index === activeRadio) || languageTypes[0]

      await AsyncStorage.setItem('tayyar-language', selected.code)
      await AsyncStorage.setItem('tayyar-language-name', selected.value)

      await i18n.changeLanguage(selected.code)
      setselectedLanguage?.(selected.value)
    } catch (error) {
      if (__DEV__) console.warn('Error during language selection:', error)
    } finally {
      setLoadingLang(false)
      setModalVisible(false)
    }
  }

  const handleClose = () => {
    if (!dontClose && !loadinglang) {
      setModalVisible(false)
    }
  }

  return (
    <Modal animationType='slide' transparent visible={modalVisible} onRequestClose={handleClose}>
      <View style={styles().layout}>
        <Pressable style={styles().backdrop} onPress={handleClose} />
        <View style={styles(currentTheme).modalContainer}>
          <View style={styles(currentTheme).flexRow}>
            <TextDefault textColor={currentTheme.fontMainColor} bolder H3 style={alignment.MBsmall}>
              {t('selectLanguage')}
            </TextDefault>
            {showCrossButton && (
              <Feather name='x-circle' size={24} color={currentTheme.newFontcolor} onPress={handleClose} />
            )}
          </View>

          <View style={styles(currentTheme).flexRow}>
            <TextDefault textColor={currentTheme.fontMainColor} style={alignment.MBsmall}>
              {t('description0')}
            </TextDefault>
          </View>

          <ScrollView
            style={{
              flex: 1,
              maxHeight: Dimensions.get('window').height * 0.5
            }}
            contentContainerStyle={{
              flexGrow: 1,
              paddingVertical: 10
            }}
            showsVerticalScrollIndicator={false}
            alwaysBounceVertical={false}
            keyboardShouldPersistTaps='handled'
          >
            {languageTypes.map((item) => (
              <TouchableOpacity
                activeOpacity={0.7}
                key={item.code}
                onPress={() => activeRadioSetter(item.index)}
                style={[styles(currentTheme).radioContainer]}
              >
                <RadioButton
                  animation='bounceIn'
                  size={13}
                  outerColor={currentTheme.iconColorDark}
                  innerColor={currentTheme.main}
                  isSelected={activeRadio === item.index}
                  onPress={() => activeRadioSetter(item.index)}
                />
                <TextDefault numberOfLines={1} textColor={currentTheme.fontMainColor} bold>
                  {item.value}
                </TextDefault>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.7}
            style={styles(currentTheme).emptyButton}
            onPress={onSelectedLanguage}
            disabled={loadinglang}
          >
            {loadinglang
              ? (
              <Spinner size='small' backColor='transparent' spinnerColor={currentTheme.iconColorDark} />
                )
              : (
              <TextDefault textColor={currentTheme.fontMainColor} center H5>
                {t('continueBtn')}
              </TextDefault>
                )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

export default LanguageModal
