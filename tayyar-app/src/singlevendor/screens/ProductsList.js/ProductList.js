import React, { useContext, useLayoutEffect, useMemo } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import ThemeContext from '../../../ui/ThemeContext/ThemeContext'
import { theme } from '../../../utils/themeColors'
import screenOptions from './screenOptions'
import ProductsList from '../../components/ProductExplorer/ProductsList'
import useHomeProducts from '../Home/useHomeProducts'
import SectionListSkeleton from '../../components/SectionListSkeleton'

const ProductList = () => {
  const route = useRoute()
  const { categoryId } = route?.params || {}
  const navigation = useNavigation()
  const { i18n } = useTranslation()
  const themeContext = useContext(ThemeContext)

  const currentTheme = useMemo(
    () => ({
      isRTL: i18n.dir() === 'rtl',
      ...theme[themeContext?.ThemeValue]
    }),
    [i18n, themeContext?.ThemeValue]
  )

  useLayoutEffect(() => {
    navigation.setOptions(
      screenOptions({
        backColor: currentTheme.themeBackground,
        fontColor: currentTheme.newFontcolor,
        iconColor: currentTheme.newIconColor,
        currentTheme,
        navigation,
        headerRight: null
      })
    )
  }, [navigation, currentTheme])

  const { loading, data: productsData } = useHomeProducts({ categoryId })
  const products = productsData?.getCategoryItemsSingleVendor?.items || []

  if (loading) {
    return <SectionListSkeleton title='' />
  }

  return (
    <ProductsList
      categoryId={categoryId}
      onClose={() => navigation.goBack()}
      isPaginated
      items={products}
    />
  )
}

export default ProductList
