import React, { useContext, useState, useMemo, useEffect, useCallback } from 'react'
import { View, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native'
import { useTranslation } from 'react-i18next'
import { FlashList } from '@shopify/flash-list'
import ThemeContext from '../../../ui/ThemeContext/ThemeContext'
import { theme } from '../../../utils/themeColors'
import ConfigurationContext from '../../../context/Configuration'
import TextDefault from '../../../components/Text/TextDefault/TextDefault'
import { scale, verticalScale } from '../../../utils/scaling'
import OrderHistoryItem from './OrderHistoryItem'
import useScheduledOrders from './useScheduledOrders'
import { buildScheduledOrderList } from '../../utils/orderHistoryHelpers'
import OrderHistorySkeleton from '../../screens/OrderHistory/OrderHistorySkeleton'
import EmptyOrdersList from './EmptyOrdersList'

const PAGE_LIMIT = 10

const ScheduledOrdersList = ({
  onOrderPress,
  currentTheme: passedTheme,
  sortOrder = 'latest'
}) => {
  const { t, i18n } = useTranslation()
  const themeContext = useContext(ThemeContext)
  const configuration = useContext(ConfigurationContext)

  const currentTheme = useMemo(
    () =>
      passedTheme || {
        isRTL: i18n.dir() === 'rtl',
        ...theme[themeContext?.ThemeValue]
      },
    [i18n, passedTheme, themeContext?.ThemeValue]
  )

  const [offset, setOffset] = useState(0)
  const [scheduledOrders, setScheduledOrders] = useState([])
  const [isLoadingMore, setIsLoadingMore] = useState(false)

  const { loading, error, refetch, orders, pageInfo } = useScheduledOrders({
    offset,
    limit: PAGE_LIMIT,
    skipQuery: false
  })

  useEffect(() => {
    if (orders && orders.length > 0) {
      const currencySymbol =
        configuration?.currencySymbol || (currentTheme.isRTL ? 'ج.م' : 'EGP')
      const transformedItems = buildScheduledOrderList({
        orders,
        currencySymbol,
        t
      })

      if (offset === 0) {
        setScheduledOrders((prev) => {
          const prevIds = prev.map((item) => `${item.type}-${item.id}`).join('|')
          const nextIds = transformedItems
            .map((item) => `${item.type}-${item.id}`)
            .join('|')
          return prevIds === nextIds ? prev : transformedItems
        })
      } else {
        setScheduledOrders((prev) => {
          const existingIds = new Set(prev.map((item) => item.id))
          const newItems = transformedItems.filter(
            (item) => item.type !== 'header' && !existingIds.has(item.id)
          )
          if (newItems.length === 0) return prev
          return [...prev, ...newItems]
        })
      }
      setIsLoadingMore(false)
    } else if (offset === 0 && !loading) {
      setScheduledOrders((prev) => (prev.length === 0 ? prev : []))
    }
  }, [orders, offset, configuration?.currencySymbol, currentTheme.isRTL, t, loading])

  useEffect(() => {
    if (error) {
      setIsLoadingMore(false)
    }
  }, [error])

  const handleLoadMore = useCallback(async() => {
    if (isLoadingMore || loading) return
    if (!pageInfo?.canShowMore) return

    setIsLoadingMore(true)
    const nextOffset = pageInfo?.nextOffset ?? offset + PAGE_LIMIT
    const previousOffset = offset
    setOffset(nextOffset)

    try {
      const { data: refetchedData } = await refetch({
        offset: nextOffset,
        limit: PAGE_LIMIT
      })
      if (!refetchedData?.scheduledOrders?.length) {
        setIsLoadingMore(false)
      }
    } catch (err) {
      if (__DEV__) {
        console.error('Error loading more scheduled orders:', err)
      }
      setIsLoadingMore(false)
      setOffset(previousOffset)
    }
  }, [isLoadingMore, loading, pageInfo, offset, refetch])

  const orderedOrders = useMemo(() => {
    if (sortOrder === 'oldest') {
      return [...scheduledOrders].reverse()
    }
    return scheduledOrders
  }, [scheduledOrders, sortOrder])

  const flatListData = useMemo(() => {
    const items = []

    if (orderedOrders.length > 0) {
      const controlItem = isLoadingMore
        ? { type: 'loader', id: 'loader-scheduled' }
        : pageInfo?.canShowMore
          ? {
              type: 'showMore',
              id: 'showMore-scheduled',
              onPress: handleLoadMore
            }
          : pageInfo?.isEndReached
            ? { type: 'endMessage', id: 'endMessage-scheduled' }
            : null

      if (sortOrder === 'oldest' && controlItem) {
        items.push(controlItem)
      }

      orderedOrders.forEach((item) => {
        items.push(item)
      })

      if (sortOrder !== 'oldest' && controlItem) {
        items.push(controlItem)
      }
    }

    return items
  }, [orderedOrders, isLoadingMore, pageInfo, handleLoadMore, sortOrder])

  const renderItem = useCallback(
    ({ item }) => {
      if (item.type === 'loader') {
        return (
          <View style={styles(currentTheme).paginationRow}>
            <ActivityIndicator size='small' color={currentTheme?.main} />
          </View>
        )
      }

      if (item.type === 'showMore') {
        return (
          <View style={styles(currentTheme).paginationRow}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={item.onPress}
              style={styles(currentTheme).showMoreButton}
            >
              <TextDefault
                textColor={currentTheme?.fontWhite}
                style={styles(currentTheme).showMoreText}
              >
                {t('Show More', {
                  defaultValue: currentTheme.isRTL ? 'عرض المزيد' : 'Show More'
                })}
              </TextDefault>
            </TouchableOpacity>
          </View>
        )
      }

      if (item.type === 'endMessage') {
        return (
          <View style={styles(currentTheme).paginationRow}>
            <TextDefault
              textColor={currentTheme?.fontMainColor}
              style={styles(currentTheme).endMessageText}
            >
              {t("There's no more orders", {
                defaultValue: currentTheme.isRTL
                  ? 'لا توجد طلبات أخرى'
                  : "There's no more orders"
              })}
            </TextDefault>
          </View>
        )
      }

      return (
        <OrderHistoryItem
          key={item?.id}
          ordersData={item}
          currentTheme={currentTheme}
          onOrderPress={onOrderPress}
        />
      )
    },
    [currentTheme, onOrderPress, t]
  )

  const keyExtractor = useCallback((item, index) => {
    if (item.type === 'header' && item.id) {
      return item.id
    }
    if (item.type === 'loader' && item.id) {
      return item.id
    }
    if (item.type === 'showMore' && item.id) {
      return item.id
    }
    if (item.type === 'endMessage' && item.id) {
      return item.id
    }
    if (item.type === 'item' && item.id) {
      return `${item.section || 'item'}-${item.id}`
    }
    return `${item.type}-${index}`
  }, [])

  const getItemType = useCallback((item) => item.type || 'item', [])

  if (loading && offset === 0) {
    return <OrderHistorySkeleton currentTheme={currentTheme} />
  }

  return (
    <FlashList
      data={flatListData}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      estimatedItemSize={80}
      showsVerticalScrollIndicator={false}
      removeClippedSubviews
      getItemType={getItemType}
      extraData={flatListData.length}
      contentContainerStyle={styles(currentTheme).listContent}
      ListEmptyComponent={
        <EmptyOrdersList
          currentTheme={currentTheme}
          title={null}
          message={t('There is no data for scheduled orders', {
            defaultValue: currentTheme.isRTL
              ? 'لا توجد طلبات مجدولة حاليًا'
              : 'There is no data for scheduled orders'
          })}
        />
      }
    />
  )
}

const styles = (props = null) =>
  StyleSheet.create({
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: verticalScale(40)
    },
    listContent: {
      flexGrow: 1
    },
    paginationRow: {
      paddingVertical: verticalScale(20),
      alignItems: 'center',
      backgroundColor: props?.themeBackground
    },
    showMoreButton: {
      backgroundColor: props?.colorBgPrimary || props?.cardColor || '#FFFFFF',
      paddingHorizontal: scale(16),
      paddingVertical: verticalScale(8),
      borderRadius: scale(10),
      borderWidth: 1,
      borderColor: props?.colorBorder || 'rgba(0,0,0,0.08)'
    },
    showMoreText: {
      fontSize: scale(12),
      fontWeight: '600',
      color: props?.fontMainColor
    },
    endMessageText: {
      fontSize: scale(12),
      color: props?.colorTextMuted || props?.fontSecondColor
    }
  })

export default ScheduledOrdersList
