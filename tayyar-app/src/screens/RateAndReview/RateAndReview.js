import React, { useState, useContext, useLayoutEffect, useEffect } from 'react'
import {
  View,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Platform
} from 'react-native'
import gql from 'graphql-tag'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMutation } from '@apollo/client'
import { HeaderBackButton } from '@react-navigation/elements'
import { MaterialIcons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import Spinner from '../../components/Spinner/Spinner'
import ImageHeader from '../../components/CustomizeComponents/ImageHeader/ImageHeader'
import styles from './styles'
import { reviewOrder } from '../../apollo/mutations'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import { FlashMessage } from '../../ui/FlashMessage/FlashMessage'
import TextDefault from '../../components/Text/TextDefault/TextDefault'
import { scale } from '../../utils/scaling'
import analytics from '../../utils/analytics'
import navigationService from '../../routes/navigationService'
import useNetworkStatus from '../../utils/useNetworkStatus'
import ErrorView from '../../components/ErrorView/ErrorView'

const REVIEWORDER = gql`
  ${reviewOrder}
`

function RateAndReview(props) {
  const Analytics = analytics()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.dir() === 'rtl'
  const [id] = useState(props?.route?.params?._id ?? null)
  const restaurant = props?.route?.params?.restaurant || {}
  const restaurantName = restaurant?.name || ''
  const [rating, setRating] = useState(0)
  const [description, setDescription] = useState('')
  const themeContext = useContext(ThemeContext)
  const currentTheme = theme[themeContext?.ThemeValue]
  const inset = useSafeAreaInsets()
  const { isConnected: connect } = useNetworkStatus()

  function onCompleted() {
    props?.navigation?.goBack()
  }

  function onError(error) {
    const message =
      error?.graphQLErrors?.[0]?.message ||
      error?.networkError?.result?.errors?.[0]?.message ||
      error?.message ||
      t('errorOccured')
    FlashMessage({ message })
  }

  const [mutate, { loading: loadingMutation }] = useMutation(REVIEWORDER, {
    onError,
    onCompleted
  })

  useLayoutEffect(() => {
    props?.navigation?.setOptions({
      headerTitle: '',
      headerTransparent: true,
      headerTitleAlign: 'center',
      headerRight: null,
      headerLeft: () => (
        <HeaderBackButton
          truncatedLabel=''
          backImage={() => (
            <View style={styles().backImageContainer}>
              <MaterialIcons
                name={isRTL ? 'arrow-forward' : 'arrow-back'}
                size={30}
                color={currentTheme.black}
              />
            </View>
          )}
          onPress={() => {
            navigationService.goBack()
          }}
        />
      )
    })
  }, [props?.navigation, isRTL, currentTheme.black])

  useEffect(() => {
    async function track() {
      try {
        if (Analytics?.events?.NAVIGATE_TO_RATEANDREVIEW) {
          await Analytics.track(Analytics.events.NAVIGATE_TO_RATEANDREVIEW)
        }
      } catch (e) {
        // Ignore analytics failures
      }
    }
    track()
  }, [Analytics])

  function onFinishRating(selectedRating) {
    setRating(selectedRating)
  }

  function onChangeText(text) {
    setDescription(text)
  }

  function onSubmit() {
    if (loadingMutation || !id) return
    if (rating > 0 && rating < 6) {
      mutate({
        variables: {
          order: id,
          rating,
          description: description.trim()
        }
      })
    } else {
      FlashMessage({
        message: t('pleaseAddStarRating', {
          defaultValue: isRTL
            ? 'يرجى اختيار التقييم أولاً'
            : 'Please add star rating first'
        })
      })
    }
  }

  if (connect === false) return <ErrorView refetchFunctions={[]} />

  return (
    <>
      <View
        style={[
          styles().flex,
          { backgroundColor: currentTheme.themeBackground }
        ]}
      >
        <View style={{ display: 'flex' }}>
          <ImageHeader image={restaurant?.image} />
          <View style={styles().mainView}>
            <TextDefault
              H4
              bolder
              center
              textColor={currentTheme.fontWhite}
              numberOfLines={1}
              ellipsizeMode='tail'
            >
              {t('RateYourOrder')}
            </TextDefault>
            {!props?.loading && Boolean(restaurantName) && (
              <View style={{ padding: scale(5) }}>
                <TextDefault
                  textColor='white'
                  paddingRight={scale(5)}
                  paddingLeft={scale(5)}
                  marginTop={scale(5)}
                  bold
                >
                  {restaurantName.length > 15
                    ? `${restaurantName.slice(0, 15)}...`
                    : restaurantName}
                </TextDefault>
              </View>
            )}
          </View>
        </View>
        <ScrollView>
          <View style={styles().reviewTextContainer}>
            <View style={styles().reviewTextSubContainer}>
              <View style={[styles().reviewTextContainerText]}>
                <TextDefault
                  textColor={currentTheme.fontMainColor}
                  H3
                  bolder
                  style={styles().reviewText}
                  isRTL
                >
                  {t('howWasMeal')}
                </TextDefault>
                <TextDefault textColor={currentTheme.fontMainColor} H5 isRTL>
                  {t('howWasMealP')}
                </TextDefault>
              </View>
            </View>
          </View>
          <View style={styles().ratingContainer}>
            <View
              style={[
                styles().ratingSubContainer,
                {
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10
                }
              ]}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={`rating-star-${star}`}
                  activeOpacity={0.7}
                  onPress={() => onFinishRating(star)}
                >
                  <MaterialIcons
                    name={star <= rating ? 'star' : 'star-border'}
                    size={36}
                    color={
                      star <= rating
                        ? currentTheme.main
                        : currentTheme.fontSecondColor
                    }
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles().line} />

          <TextDefault
            textColor={currentTheme.fontMainColor}
            H3
            bolder
            style={{ padding: 20, marginTop: 20 }}
            isRTL
          >
            {t('yourExperience')}
          </TextDefault>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles().inputContainer}
          >
            <View style={styles(currentTheme).inputSubContainer}>
              <TextInput
                style={[
                  styles().textinput,
                  {
                    color: currentTheme.fontMainColor,
                    fontSize: scale(12),
                    textAlign: isRTL ? 'right' : 'left'
                  }
                ]}
                placeholderTextColor={currentTheme.fontSecondColor}
                value={description}
                onChangeText={onChangeText}
                multiline
                maxLength={144}
                placeholder={t('reviewPlaceholder')}
              />
            </View>
          </KeyboardAvoidingView>
          <View style={styles().btnContainer}>
            <View style={styles().btnSubContainer}>
              {loadingMutation && (
                <Spinner
                  backColor='transparent'
                  spinnerColor={currentTheme.main}
                />
              )}
              {!loadingMutation && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={onSubmit}
                  style={styles(currentTheme).btnTouch}
                >
                  <TextDefault textColor={currentTheme.black} H3 bold>
                    {t('submit')}
                  </TextDefault>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </ScrollView>
      </View>
      <View
        style={{
          paddingBottom: inset.bottom,
          backgroundColor: currentTheme.themeBackground
        }}
      />
    </>
  )
}

export default RateAndReview
