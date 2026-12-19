import React, { useCallback, useContext, useEffect } from 'react'
import { View, StatusBar, Platform, FlatList } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import styles from './styles'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import analytics from '../../utils/analytics'
import { useFocusEffect } from '@react-navigation/native'
import { HeaderBackButton } from '@react-navigation/elements'
import { MaterialIcons } from '@expo/vector-icons'
import navigationService from '../../routes/navigationService'
import { scale } from '../../utils/scaling'
import { useTranslation } from 'react-i18next'
import Accordion from '../../components/Accordion/Accordion'
import useNetworkStatus from '../../utils/useNetworkStatus'
import ErrorView from '../../components/ErrorView/ErrorView'

const FAQs = [
  { id: 1, heading: 'faq1', description: 'faq1Description' },
  { id: 2, heading: 'faq2', description: 'faq2Description' },
  { id: 3, heading: 'faq3', description: 'faq3Description' },
  { id: 4, heading: 'faq4', description: 'faq4Description' },
  { id: 5, heading: 'faq5', description: 'faq5Description' },
  { id: 6, heading: 'faq6', description: 'faq6Description' },
  { id: 7, heading: 'faq7', description: 'faq7Description' }
]

const FaqSeparator = () => <View style={{ height: 10 }} />

const Help = (props) => {
  const Analytics = analytics()
  const { t, i18n } = useTranslation()
  const themeContext = useContext(ThemeContext)
  const isDarkTheme = themeContext?.ThemeValue === 'Dark'
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'android') {
        StatusBar.setBackgroundColor(currentTheme.menuBar)
      }
      StatusBar.setBarStyle(isDarkTheme ? 'light-content' : 'dark-content')
    }, [currentTheme.menuBar, isDarkTheme])
  )

  useEffect(() => {
    async function Track() {
      try {
        await Analytics.track(Analytics.events?.NAVIGATE_TO_FAQS || 'NAVIGATE_TO_FAQS')
      } catch (_err) {
        // ignore analytics failure
      }
    }
    Track()
  }, [Analytics])

  useEffect(() => {
    props?.navigation?.setOptions({
      headerTitle: t('titleFAQ'),
      headerTitleAlign: 'center',
      headerRight: null,
      headerTitleStyle: {
        color: currentTheme.newFontcolor,
        fontWeight: 'bold'
      },
      headerTitleContainerStyle: {
        marginTop: '2%',
        paddingLeft: scale(25),
        paddingRight: scale(25),
        height: '75%',
        marginLeft: 0
      },
      headerStyle: {
        backgroundColor: currentTheme.newheaderBG,
        elevation: 0
      },
      headerLeft: () => (
        <HeaderBackButton
          truncatedLabel=''
          backImage={() => (
            <View>
              <MaterialIcons name='arrow-back' size={25} color={currentTheme.newIconColor} />
            </View>
          )}
          onPress={() => {
            navigationService.goBack()
          }}
        />
      )
    })
  }, [
    props?.navigation,
    currentTheme.newFontcolor,
    currentTheme.newheaderBG,
    currentTheme.newIconColor,
    t
  ])

  const { isConnected: connect } = useNetworkStatus()
  if (connect === false) return <ErrorView refetchFunctions={[]} />

  return (
    <SafeAreaView edges={['bottom', 'right', 'left']} style={styles(currentTheme).flex}>
      <StatusBar
        barStyle={isDarkTheme ? 'light-content' : 'dark-content'}
        backgroundColor={currentTheme.themeBackground}
      />
      <View style={[styles(currentTheme).flex, styles(currentTheme).mainContainer]}>
        <FlatList
          data={FAQs}
          keyExtractor={(item) => `Faq-${item.id}`}
          ItemSeparatorComponent={FaqSeparator}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles(currentTheme).listContent}
          renderItem={({ item }) => (
            <Accordion heading={t(item.heading)}>
              <TextDefault textColor={currentTheme.newFontcolor} isRTL style={styles(currentTheme).faqAnswer}>
                {t(item.description)}
              </TextDefault>
            </Accordion>
          )}
        />
      </View>
    </SafeAreaView>
  )
}

export default Help
