import React, { useCallback, useContext, useMemo } from 'react'
import { View, TouchableOpacity, FlatList } from 'react-native'
import { useSubscription } from '@apollo/client'
import gql from 'graphql-tag'
import { useTranslation } from 'react-i18next'
import { subscriptionOrder } from '../../apollo/subscriptions'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { theme } from '../../utils/themeColors'
import TextDefault from '../Text/TextDefault/TextDefault'
import TextError from '../Text/TextError/TextError'
import { alignment } from '../../utils/alignment'
import styles from './styles'
import Spinner from '../../components/Spinner/Spinner'
import OrdersContext from '../../context/Orders'
import ConfigurationContext from '../../context/Configuration'
import StarIcon from '../../assets/SVG/imageComponents/starIcon'
import EmptyView from '../EmptyView/EmptyView'
import { ORDER_STATUS_ENUM } from '../../utils/enums'
import CachedImage from '../CachedImage'

const EmptyViewPastOrders = ({ currentTheme }) => {
  const orderStatusActive = ['PENDING', 'PICKED', 'ACCEPTED', 'ASSIGNED']
  const orderStatusInactive = ['DELIVERED', 'COMPLETED']
  const { orders = [], loadingOrders, errorOrders } = useContext(OrdersContext)

  if (loadingOrders) {
    return (
      <Spinner
        visible={loadingOrders}
        backColor='transparent'
        spinnerColor={currentTheme?.main}
      />
    )
  }
  if (errorOrders) return <TextError text={errorOrders.message} />

  const hasActiveOrders = orders.some((o) =>
    orderStatusActive.includes(o.orderStatus)
  )
  const hasPastOrders = orders.some((o) =>
    orderStatusInactive.includes(o.orderStatus)
  )

  if (hasActiveOrders || hasPastOrders) return null
  return (
    <EmptyView
      title='titleEmptyPastOrders'
      description='emptyPastOrdersDesc'
      buttonText='emptyPastOrdersBtn'
      navigateTo='Discovery'
    />
  )
}

const PastOrders = ({ navigation, error, pastOrders, onPressReview }) => {
  const { i18n } = useTranslation()
  const themeContext = useContext(ThemeContext)
  const currentTheme = useMemo(
    () => ({
      isRTL: i18n.dir() === 'rtl',
      ...theme[themeContext?.ThemeValue]
    }),
    [i18n, themeContext?.ThemeValue]
  )
  const configuration = useContext(ConfigurationContext)
  const { reFetchOrders, fetchMoreOrdersFunc, networkStatusOrders } =
    useContext(OrdersContext)

  const renderItem = useCallback(
    ({ item }) => (
      <Item
        item={item}
        navigation={navigation}
        currentTheme={currentTheme}
        configuration={configuration}
        onPressReview={onPressReview}
      />
    ),
    [configuration, currentTheme, navigation, onPressReview]
  )

  const emptyState = useMemo(
    () => <EmptyViewPastOrders currentTheme={currentTheme} />,
    [currentTheme]
  )

  // Only blank the screen on the very first load. During pull-to-refresh
  // (networkStatus 4) Apollo's `loading` is also true, but we keep the list /
  // empty-state mounted so the RefreshControl spinner shows above the content.
  if (networkStatusOrders === 1) {
    return (
      <Spinner
        size='small'
        backColor={currentTheme.themeBackground}
        spinnerColor={currentTheme.main}
      />
    )
  }
  if (error) return <TextError text={error.message} />

  return (
    <FlatList
      data={pastOrders || []}
      renderItem={renderItem}
      keyExtractor={(item, index) => item?._id || String(index)}
      ListEmptyComponent={emptyState}
      refreshing={networkStatusOrders === 4}
      onRefresh={() => networkStatusOrders === 7 && reFetchOrders?.()}
      onEndReached={fetchMoreOrdersFunc}
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={6}
      removeClippedSubviews
    />
  )
}

const formatDeliveredAt = (deliveredAt) => {
  if (!deliveredAt) {
    return 'N/A'
  }

  const deliveryDate = new Date(deliveredAt)

  if (Number.isNaN(deliveryDate.getTime())) {
    return 'N/A'
  }

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  const day = deliveryDate.getDate()
  const month = months[deliveryDate.getMonth()]
  const hours = deliveryDate.getHours()
  const minutes = deliveryDate.getMinutes()

  const formattedDay = day < 10 ? `0${day}` : String(day)
  const formattedHours = hours < 10 ? `0${hours}` : String(hours)
  const formattedMinutes = minutes < 10 ? `0${minutes}` : String(minutes)

  return `${formattedDay} ${month} ${formattedHours}:${formattedMinutes}`
}

const getItems = (items) => {
  return (items || [])
    .map(
      (item) =>
        `${item?.quantity ?? 1}x ${item?.title || ''}${item?.variation?.title ? `(${item.variation.title})` : ''}`
    )
    .join('\n')
}

const Item = ({ item, navigation, currentTheme, configuration, onPressReview }) => {
  useSubscription(
    gql`
      ${subscriptionOrder}
    `,
    {
      variables: { id: item._id },
      skip: !item?._id || item.orderStatus === ORDER_STATUS_ENUM.DELIVERED
    }
  )
  const { t } = useTranslation()
  const currencySymbol = configuration?.currencySymbol || 'EGP'
  const parsedAmount = Number(item?.orderAmount)
  const formattedAmount = Number.isFinite(parsedAmount)
    ? parsedAmount.toFixed(2)
    : '0.00'
  const isCancelled =
    item?.orderStatus === 'CANCELLED' || item?.orderStatus === 'CANCELLEDBYREST'

  return (
    <View style={{ ...alignment.MBsmall }}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() =>
          navigation.navigate('OrderDetail', {
            _id: item._id,
            currencySymbol,
            restaurant: item.restaurant,
            user: item.user
          })
        }
      >
        <View style={styles(currentTheme).subContainer}>
          {isCancelled && (
            <View style={{ display: 'flex', paddingBottom: 10 }}>
              <View
                style={{
                  borderRadius: 14,
                  alignSelf: 'flex-end',
                  backgroundColor: currentTheme.statusBgColor,
                  padding: 8
                }}
              >
                <TextDefault
                  textColor='black'
                  uppercase
                  bolder
                  numberOfLines={2}
                  style={[styles(currentTheme).restaurantName]}
                  isRTL
                >
                  {t(item.orderStatus, { defaultValue: item.orderStatus })}
                </TextDefault>
              </View>
            </View>
          )}

          <View
            style={{
              flexDirection: currentTheme?.isRTL ? 'row-reverse' : 'row'
            }}
          >
            <CachedImage
              style={styles(currentTheme).restaurantImage}
              resizeMode='cover'
              source={{ uri: item?.restaurant?.image || '' }}
            />
            <View style={styles(currentTheme).textContainer2}>
              <View
                style={{
                  flexDirection: currentTheme?.isRTL ? 'row-reverse' : 'row'
                }}
              >
                <View style={styles().subContainerLeft}>
                  <TextDefault
                    textColor={currentTheme.fontMainColor}
                    uppercase
                    bolder
                    numberOfLines={2}
                    style={styles(currentTheme).restaurantName}
                    isRTL
                  >
                    {item?.restaurant?.name || ''}
                  </TextDefault>
                </View>
                <View style={styles(currentTheme).subContainerRight}>
                  <TextDefault textColor={currentTheme.fontMainColor} bolder isRTL>
                    {currencySymbol}
                    {formattedAmount}
                  </TextDefault>
                </View>
              </View>
              <View style={{ marginTop: 'auto' }}>
                <TextDefault
                  numberOfLines={1}
                  style={{ ...alignment.MTxSmall }}
                  textColor={currentTheme.secondaryText}
                  isRTL
                >
                  {isCancelled
                    ? `${t('cancelledOn')} ${formatDeliveredAt(item?.cancelledAt || item?.completionTime)}`
                    : `${t('deliveredOn')} ${formatDeliveredAt(item?.deliveredAt)}`}
                </TextDefault>
                <TextDefault
                  numberOfLines={1}
                  style={{ ...alignment.MTxSmall }}
                  textColor={currentTheme.secondaryText}
                  isRTL
                >
                  {getItems(item?.items)}
                </TextDefault>
              </View>
            </View>
          </View>
          <View style={styles().rateOrderContainer}>
            <TouchableOpacity
              activeOpacity={0.7}
              style={styles(currentTheme).subContainerButton}
              onPress={() => navigation.navigate('Reorder', { item })}
            >
              <TextDefault textColor={currentTheme.black} H5 bolder B700 center>
                {t('reOrder')}
              </TextDefault>
            </TouchableOpacity>
          </View>
          {!isCancelled && (
            <View style={styles(currentTheme).starsContainer}>
              <View>
                <TextDefault H5 bolder textColor={currentTheme.newFontcolor} isRTL>
                  {t('tapToRate')}
                </TextDefault>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                {[1, 2, 3, 4, 5].map((index) => (
                  <StarIcon
                    disabled={Boolean(item?.review)}
                    key={`star-icon-${index}`}
                    isFilled={index <= (item?.review?.rating || 0)}
                    onPress={() => onPressReview?.(item, index)}
                  />
                ))}
              </View>
            </View>
          )}
        </View>
      </TouchableOpacity>
    </View>
  )
}

export default React.memo(PastOrders)
