import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { View, StatusBar, Platform, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import styles from '../Help/styles'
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
import useNetworkStatus from '../../utils/useNetworkStatus'
import ErrorView from '../../components/ErrorView/ErrorView'
import UserContext from '../../context/User'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import { useQuery } from '@apollo/client'
import { GET_USER_SUPPORT_TICKETS } from '../../apollo/queries'
import SupportTicketModal from '../../components/Help/SupportTicketModal'
import SupportChatModal from '../../components/Help/SupportChatModal'

const toTimestamp = (value) => {
  if (value == null || value === '') return 0
  const asNumber = Number(value)
  if (Number.isFinite(asNumber) && asNumber > 0) return asNumber
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const CustomerSupport = (props) => {
  const Analytics = analytics()
  const { t, i18n } = useTranslation()
  const themeContext = useContext(ThemeContext)
  const isDarkTheme = themeContext?.ThemeValue === 'Dark'
  const currentTheme = {
    isRTL: i18n.dir() === 'rtl',
    ...(theme[themeContext?.ThemeValue] || theme.Pink)
  }
  const { isLoggedIn, profile } = useContext(UserContext)
  const [isTicketModalVisible, setIsTicketModalVisible] = useState(false)
  const [isChatModalVisible, setIsChatModalVisible] = useState(false)
  const [selectedTicket, setSelectedTicket] = useState(null)

  const {
    data: ticketsData,
    loading: ticketsLoading,
    refetch: refetchTickets
  } = useQuery(GET_USER_SUPPORT_TICKETS, {
    variables: {
      input: {
        userId: profile?._id,
        filters: {
          page: 1,
          limit: 10
        }
      }
    },
    skip: !isLoggedIn || !profile?._id,
    fetchPolicy: 'network-only',
    onError: () => {
      FlashMessage({
        message: t('tickets_fetch_error_message'),
        duration: 3000
      })
    }
  })

  const rawTickets = ticketsData?.getSingleUserSupportTickets?.tickets
  const sortedTickets = useMemo(() => {
    const list = Array.isArray(rawTickets) ? rawTickets : []
    return [...list].sort((a, b) => {
      const dateA = toTimestamp(a?.updatedAt || a?.createdAt)
      const dateB = toTimestamp(b?.updatedAt || b?.createdAt)
      return dateB - dateA
    })
  }, [rawTickets])

  const activeSupportTicket = useMemo(
    () => sortedTickets.find((ticket) => ['open', 'inProgress'].includes(ticket?.status)),
    [sortedTickets]
  )

  const formatDate = (dateValue) => {
    try {
      const timestamp = toTimestamp(dateValue)
      if (!timestamp) return ''
      const locale = i18n.language || 'en'
      return new Date(timestamp).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    } catch (_error) {
      return ''
    }
  }

  const openSupportComposer = () => {
    if (!isLoggedIn) {
      FlashMessage({ message: t('loginRequired', 'Please login to contact support') })
      props?.navigation?.navigate('Login')
      return
    }

    if (activeSupportTicket) {
      setSelectedTicket(activeSupportTicket)
      setIsChatModalVisible(true)
      FlashMessage({
        message: `${t('support_chat_title')}: ${t('in_progress_status_label')}`,
        duration: 2500
      })
      return
    }

    setIsTicketModalVisible(true)
  }

  const openChatForTicket = (ticket) => {
    setSelectedTicket(ticket)
    setIsChatModalVisible(true)
  }

  const handleTicketCreated = (ticket) => {
    if (!ticket) return
    refetchTickets?.()
    setSelectedTicket(ticket)
    setIsChatModalVisible(true)
  }

  const localizeTicketTitle = (title) =>
    String(title ?? '').replace(/^Order Issue(?=\s*-)/, t('order_issue_title'))

  const localizeTicketDescription = (description) =>
    String(description ?? '').replace(/^Order ID(?=:)/, t('order_id_label'))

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
        await Analytics.track('NAVIGATE_TO_CUSTOMER_SUPPORT')
      } catch (_err) {
        // ignore analytics failure
      }
    }
    Track()
  }, [Analytics])

  useEffect(() => {
    props?.navigation?.setOptions({
      headerTitle: t('CustomerSupport'),
      headerTitleAlign: 'center',
      headerRight: null,
      headerTitleStyle: {
        color: currentTheme.newFontcolor,
        fontWeight: 'bold'
      },
      headerTitleContainerStyle: {
        paddingLeft: scale(25),
        paddingRight: scale(25),
        marginLeft: 0,
        marginRight: 0
      },
      headerStyle: {
        backgroundColor: currentTheme.newheaderBG,
        elevation: 0,
        shadowOpacity: 0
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
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles(currentTheme).mainContainer}>
        <View style={styles(currentTheme).supportCard}>
          <TextDefault textColor={currentTheme.fontMainColor} bold H4 isRTL>
            {t('still_need_help_label', 'Still need help?')}
          </TextDefault>
          <TextDefault textColor={currentTheme.secondaryText} style={styles(currentTheme).supportSubText} isRTL>
            {t('support_team_available_message', 'Send a message to our support team and continue the conversation in-app.')}
          </TextDefault>
          <TouchableOpacity activeOpacity={0.85} style={styles(currentTheme).supportButton} onPress={openSupportComposer}>
            <MaterialIcons name='chat' size={20} color={currentTheme.color4} />
            <TextDefault textColor={currentTheme.color4} bold style={styles(currentTheme).supportButtonText}>
              {t('chat_with_person_button', 'Chat with support')}
            </TextDefault>
          </TouchableOpacity>
        </View>

        <View style={styles(currentTheme).ticketSection}>
          <View style={styles(currentTheme).ticketSectionHeader}>
            <TextDefault textColor={currentTheme.fontMainColor} bold H4 isRTL>
              {t('your_customer_support_tickets_label', 'Your Customer Support Tickets')}
            </TextDefault>
            {isLoggedIn && ticketsLoading ? <ActivityIndicator size='small' color={currentTheme.primary} /> : null}
          </View>

          {!isLoggedIn
            ? (
            <View style={styles(currentTheme).emptyTicketState}>
              <TextDefault textColor={currentTheme.secondaryText} center>
                {t('loginRequired', 'Please login to view your support chats.')}
              </TextDefault>
            </View>
              )
            : ticketsLoading
              ? (
            <View style={styles(currentTheme).emptyTicketState}>
              <ActivityIndicator size='small' color={currentTheme.primary} />
            </View>
                )
              : sortedTickets.length > 0
                ? (
                    sortedTickets.map((ticket) => {
                      const isClosed = ticket?.status === 'closed'
                      const isInProgress = ticket?.status === 'inProgress'
                      return (
                <TouchableOpacity
                  key={ticket._id}
                  activeOpacity={0.85}
                  onPress={() => openChatForTicket(ticket)}
                  style={styles(currentTheme).ticketCard}
                >
                  <View style={styles(currentTheme).ticketTopRow}>
                    <TextDefault textColor={currentTheme.fontFourthColor} bold H5 numberOfLines={1} style={styles(currentTheme).ticketTitle} isRTL>
                      {localizeTicketTitle(ticket.title)}
                    </TextDefault>
                    <View
                      style={[
                        styles(currentTheme).statusBadge,
                        {
                          backgroundColor: isClosed
                            ? currentTheme.gray200
                            : isInProgress
                              ? currentTheme.lightBlue
                              : currentTheme.primary
                        }
                      ]}
                    >
                      <TextDefault small bold textColor={isClosed ? currentTheme.gray700 : currentTheme.color4}>
                        {isInProgress ? t('in_progress_status_label') : isClosed ? t('Closed') : t('Open')}
                      </TextDefault>
                    </View>
                  </View>
                  <TextDefault textColor={currentTheme.secondaryText} small numberOfLines={2} style={styles(currentTheme).ticketDescription} isRTL>
                    {localizeTicketDescription(ticket.description)}
                  </TextDefault>
                  <View style={styles(currentTheme).ticketMetaRow}>
                    <TextDefault textColor={currentTheme.gray500} smaller>
                      {t('created_label', 'Created')} {formatDate(ticket.createdAt)}
                    </TextDefault>
                    <MaterialIcons
                      name={currentTheme.isRTL ? 'chevron-left' : 'chevron-right'}
                      size={22}
                      color={currentTheme.gray500}
                    />
                  </View>
                </TouchableOpacity>
                      )
                    })
                  )
                : (
            <View style={styles(currentTheme).emptyTicketState}>
              <MaterialIcons name='support-agent' size={38} color={currentTheme.primary} />
              <TextDefault textColor={currentTheme.fontMainColor} bold H5 style={styles(currentTheme).emptyTicketTitle}>
                {t('no_tickets_found_label', 'No support tickets yet')}
              </TextDefault>
              <TextDefault textColor={currentTheme.secondaryText} center small style={styles(currentTheme).emptyTicketDescription}>
                {t('no_support_tickets_yet_message', 'Start a chat with support and your conversation will appear here.')}
              </TextDefault>
            </View>
                  )}
        </View>
      </ScrollView>

      <SupportTicketModal
        visible={isTicketModalVisible}
        currentTheme={currentTheme}
        onClose={() => setIsTicketModalVisible(false)}
        onCreated={handleTicketCreated}
        onOpenExistingTicket={(ticket) => {
          if (!ticket) return
          setSelectedTicket(ticket)
          setIsChatModalVisible(true)
        }}
        existingOpenTicket={activeSupportTicket}
        userName={profile?.name}
        userEmail={profile?.email}
      />

      <SupportChatModal
        visible={isChatModalVisible}
        currentTheme={currentTheme}
        ticket={selectedTicket}
        onClose={() => {
          setIsChatModalVisible(false)
          refetchTickets?.()
        }}
      />
    </SafeAreaView>
  )
}

export default CustomerSupport
