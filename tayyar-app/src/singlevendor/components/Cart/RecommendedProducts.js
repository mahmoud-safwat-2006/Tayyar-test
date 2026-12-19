import React from 'react'
import { useTranslation } from 'react-i18next'
import useGetRecommendedFoods from './useGetRecommendedProducts'
import HorizontalProductsList from '../HorizontalProductsList'

const RecommendedProducts = ({ cartItemId }) => {
  const { t, i18n } = useTranslation()
  const { data, loading } = useGetRecommendedFoods({ foodId: cartItemId })
  const items = data?.getRecommendedFoods?.items || []

  if (!loading && items.length === 0) {
    return null
  }

  return (
    <HorizontalProductsList
      showSeeAll={false}
      listTitle={t('recommendedForYou', {
        defaultValue: i18n.dir() === 'rtl' ? 'مقترح لك' : 'Recommended for you'
      })}
      ListData={items}
      isLoading={loading}
      containerStyles={{ paddingHorizontal: 0 }}
    />
  )
}

export default React.memo(RecommendedProducts)
