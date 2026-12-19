import React, { useContext, useState } from 'react'
import { View, StyleSheet, TouchableOpacity, Image } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import ThemeContext from '../../../../ui/ThemeContext/ThemeContext'
import { theme } from '../../../../utils/themeColors'
import { scale } from '../../../../utils/scaling'
import TextDefault from '../../../../components/Text/TextDefault/TextDefault'
import { normalizeSingleVendorMediaUrl } from '../../../../utils/mediaUrl'

const OrderItemRow = ({ item, currencySymbol, currentTheme, isExpanded, t }) => {
  if (!isExpanded) return null

  const unitPrice = Number(item?.variation?.price) || 0
  const qty = Number(item?.foodQuantity) || 0
  const lineTotal = (unitPrice * qty).toFixed(2)

  return (
    <View style={styles(currentTheme).itemRow}>
      <Image
        source={{ uri: normalizeSingleVendorMediaUrl(item?.image) }}
        style={styles().itemImage}
      />
      <View style={styles().itemContent}>
        <TextDefault
          textColor={currentTheme.fontMainColor}
          bold
          isRTL
          numberOfLines={1}
        >
          {item?.foodTitle || ''}
        </TextDefault>
        {Boolean(item?.description) && (
          <TextDefault textColor={currentTheme.gray500} small bold isRTL>
            {item.description}
          </TextDefault>
        )}
        <TextDefault textColor={currentTheme.gray500} small bold isRTL>
          {t('qty', { defaultValue: currentTheme.isRTL ? 'الكمية' : 'Qty' })}{' '}
          {item?.foodQuantity ?? 1}
        </TextDefault>
      </View>
      <View style={styles().itemRight}>
        <TextDefault textColor={currentTheme.fontMainColor} isRTL>
          {currencySymbol} {lineTotal}
        </TextDefault>
      </View>
    </View>
  )
}

const OrderItemsSection = ({
  items = [],
  currencySymbol,
  initialExpanded = false
}) => {
  const { t, i18n } = useTranslation()
  const themeContext = useContext(ThemeContext)
  const isRTL = i18n.dir() === 'rtl'
  const currentTheme = {
    isRTL,
    ...theme[themeContext?.ThemeValue]
  }
  const resolvedCurrency = currencySymbol || (isRTL ? 'ج.م' : 'EGP')

  const [expanded, setExpanded] = useState(initialExpanded)
  const safeItems = Array.isArray(items) ? items : []
  const totalItems = safeItems.length
  const displayImages = safeItems.slice(0, 3)
  const remainingCount = totalItems - displayImages.length

  const getItemsSummary = () => {
    const names = safeItems.map((item) => item?.foodTitle || '').join(' + ')
    return names.length > 30 ? `${names.substring(0, 30)}...` : names
  }

  return (
    <View style={styles(currentTheme).container}>
      <TextDefault
        textColor={currentTheme.fontMainColor}
        H5
        bolder
        isRTL
        style={styles().sectionTitle}
      >
        {t('Order items', {
          defaultValue: isRTL ? 'أصناف الطلب' : 'Order items'
        })}
      </TextDefault>

      {safeItems.length === 1
        ? null
        : (
        <TouchableOpacity
          style={styles(currentTheme).collapsedRow}
          onPress={() => setExpanded(!expanded)}
          activeOpacity={0.7}
        >
          <View style={styles(currentTheme).imageStack}>
            {displayImages.map((item, index) => (
              <Image
                key={index}
                source={{ uri: normalizeSingleVendorMediaUrl(item?.image) }}
                style={[
                  styles().stackedImage,
                  {
                    marginStart: index > 0 ? -scale(12) : 0,
                    zIndex: displayImages.length - index
                  }
                ]}
              />
            ))}
            {remainingCount > 0 && (
              <View
                style={[
                  styles(currentTheme).remainingBadge,
                  { marginStart: -scale(12) }
                ]}
              >
                <TextDefault textColor={currentTheme.fontMainColor} small bold>
                  +{remainingCount}
                </TextDefault>
              </View>
            )}
          </View>
          <View style={styles().summaryContent}>
            <TextDefault
              textColor={currentTheme.fontMainColor}
              isRTL
              numberOfLines={1}
              style={styles().summaryText}
              bold
            >
              {getItemsSummary()}
            </TextDefault>
          </View>
          <Feather
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={currentTheme.fontMainColor}
          />
        </TouchableOpacity>
          )}

      {(expanded || safeItems.length === 1) && (
        <View
          style={[
            styles().itemsList,
            { marginTop: safeItems.length === 1 ? 3 : undefined }
          ]}
        >
          {safeItems.map((item, index) => (
            <OrderItemRow
              key={item?.id || index}
              item={item}
              currencySymbol={resolvedCurrency}
              currentTheme={currentTheme}
              isExpanded
              t={t}
            />
          ))}
        </View>
      )}
    </View>
  )
}

const styles = (props = null) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: scale(16),
      paddingVertical: scale(16)
    },
    sectionTitle: {
      marginBottom: scale(12)
    },
    collapsedRow: {
      flexDirection: props?.isRTL ? 'row-reverse' : 'row',
      alignItems: 'center'
    },
    imageStack: {
      flexDirection: props?.isRTL ? 'row-reverse' : 'row',
      alignItems: 'center'
    },
    stackedImage: {
      width: scale(36),
      height: scale(36),
      borderRadius: scale(18),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: props?.colorBorder || '#E5E7EB'
    },
    remainingBadge: {
      width: scale(36),
      height: scale(36),
      borderRadius: scale(18),
      backgroundColor: props?.gray100 || '#F3F4F6',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: props?.colorBorder || '#E5E7EB'
    },
    summaryContent: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center'
    },
    summaryText: {
      textAlign: 'center'
    },
    itemsList: {
      marginTop: scale(16)
    },
    itemRow: {
      flexDirection: props?.isRTL ? 'row-reverse' : 'row',
      paddingVertical: scale(12),
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: props?.colorBorder || '#E5E7EB'
    },
    itemImage: {
      width: scale(48),
      height: scale(48),
      borderRadius: scale(8)
    },
    itemContent: {
      flex: 1,
      marginStart: scale(12),
      gap: scale(6)
    },
    itemRight: {
      alignItems: 'flex-end'
    }
  })

export default OrderItemsSection
