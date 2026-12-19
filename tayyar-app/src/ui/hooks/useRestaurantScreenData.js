import { useState, useEffect } from 'react'
import { Alert } from 'react-native'
import { useTranslation } from 'react-i18next'
import { gql, useQuery } from '@apollo/client'
import { escapeRegExp } from '../../utils/regex'
import { isOpen } from '../../utils/customFunctions'
import { FlashMessage } from '../../components/FlashMessage/FlashMessage'
import {
  popularItems,
  GET_SUB_CATEGORIES,
  food,
  popularFoodItems
} from '../../apollo/queries'

const POPULAR_ITEMS = gql`
  ${popularItems}
`
const FOOD = gql`
  ${food}
`
const POPULAR_FOOD_ITEMS = gql`
  ${popularFoodItems}
`

export const useRestaurantData = (
  restaurantId,
  _propsData,
  data,
  client,
  navigation
) => {
  const { t } = useTranslation()
  const [selectedLabel, setSelectedLabel] = useState(0)
  const [buttonClicked, setButtonClicked] = useState(false)
  const [relatedSubCategories, setRelatedSubCategories] = useState([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [filterData, setFilterData] = useState([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [selectedSubCtg, setSelectedSubCtg] = useState('')
  const [selectedPrntCtg, setSelectedPrntCtg] = useState('')

  // Queries
  const { data: popularItemsData } = useQuery(POPULAR_ITEMS, {
    variables: { restaurantId },
    skip: !restaurantId
  })

  const { data: popularFoodsItems } = useQuery(POPULAR_FOOD_ITEMS, {
    variables: { restaurantId },
    skip: !restaurantId
  })

  const { data: subCategoriesData, loading: subCategoriesLoading } = useQuery(
    GET_SUB_CATEGORIES,
    {
      onError: (error) => {
        FlashMessage({
          message: error?.message || t('errorOccured')
        })
      }
    }
  )

  const fetchFoodDetails = (itemId) => {
    try {
      return client?.readFragment({ id: `Food:${itemId}`, fragment: FOOD }) || null
    } catch (error) {
      if (__DEV__) {
        console.error(`Error reading fragment for Food:${itemId}`, error)
      }
      return null
    }
  }

  const dataList =
    popularItemsData?.popularItems?.map((item) => fetchFoodDetails(item?.id)) || []

  const processCategories = (restaurant) => {
    if (!restaurant) {
      return { sortedDeals: [], merged_food_items: [], deals: [] }
    }

    const foodImageById = {}
    restaurant?.categories?.forEach((cat) => {
      cat?.foods?.forEach((foodItem) => {
        if (
          foodItem?._id &&
          foodItem?.image &&
          String(foodItem.image).trim() !== ''
        ) {
          foodImageById[foodItem._id] = foodItem.image
        }
      })
    })

    const popularFoods = (popularFoodsItems?.popularFoodItems || []).map(
      (foodItem) => {
        const hasImage =
          foodItem?.image && String(foodItem.image).trim() !== ''
        if (hasImage) return foodItem
        const fallbackImage = foodImageById[foodItem?._id]
        return fallbackImage ? { ...foodItem, image: fallbackImage } : foodItem
      }
    )

    const popularSection = {
      title: 'Popular',
      parentCategoryTitle: 'Popular',
      subCategoryTitle: null,
      foods: popularFoods
    }

    const allDeals =
      restaurant?.categories?.filter((cat) => cat?.foods?.length) || []
    const subCategories = subCategoriesData?.subCategories || []

    const groupedSubcategoriesObj = subCategories.reduce((acc, subCtg) => {
      if (!acc[subCtg.parentCategoryId]) {
        acc[subCtg.parentCategoryId] = []
      }
      acc[subCtg.parentCategoryId].push(subCtg)
      return acc
    }, {})

    const groupedSubcategoriesArr = Object.values(
      groupedSubcategoriesObj
    ).flat()

    const parentCategories =
      allDeals.filter((ctg) =>
        groupedSubcategoriesArr.some(
          (subCtg) =>
            subCtg?.parentCategoryId !== ctg?._id &&
            ctg?.foods?.some(
              (foodItem) => foodItem?.subCategory !== subCtg?.parentCategoryId
            )
        )
      ) || []

    const foodItemsWithoutSubCtgs = allDeals.flatMap((ctg) => {
      const foodsWithoutSubCtgs =
        ctg?.foods?.filter(
          (foodItem) => !foodItem?.subCategory && !foodItem?.isOutOfStock
        ) || []
      return foodsWithoutSubCtgs.length > 0
        ? [
            {
              parentCategoryTitle: ctg.title,
              subCategoryTitle: null,
              foods: foodsWithoutSubCtgs
            }
          ]
        : []
    })

    const map = new Map()
    const sortedDeals = allDeals.flatMap((ctg) => {
      if (!ctg?.foods?.length) return []

      return (
        groupedSubcategoriesArr
          .filter((subCtg) => subCtg.parentCategoryId === ctg._id)
          .flatMap((subCtg) => {
            const item = {
              subCategoryTitle:
                ctg.foods?.some(
                  (fd) => fd?.subCategory === subCtg?._id && !fd?.isOutOfStock
                ) && subCtg?.title,
              parentCategoryTitle: '',
              foods: subCtg?._id
                ? ctg.foods.filter(
                  (fd) => fd?.subCategory === subCtg?._id && !fd?.isOutOfStock
                )
                : ctg.foods.filter(
                  (fd) => fd?.subCategory === ctg?._id && !fd?.isOutOfStock
                )
            }

            if (
              ctg._id === subCtg?.parentCategoryId ||
              (ctg?._id !== null && subCtg?.parentCategoryId !== ctg?._id)
            ) {
              if (!map.get(ctg._id)) {
                item.parentCategoryTitle = ctg?.title
                map.set(ctg._id, true)
              }
            }
            return [item]
          }) || []
      )
    })

    const mergedFoodItems = [
      popularSection,
      ...sortedDeals,
      ...foodItemsWithoutSubCtgs,
      ...parentCategories.map((ctg) => ({
        parentCategoryId: ctg?._id,
        subCategoryTitle: null,
        foods:
          ctg?.foods?.filter(
            (foodItem) => !foodItem?.subCategory && !foodItem?.isOutOfStock
          ) || []
      }))
    ]

    return {
      sortedDeals,
      merged_food_items: mergedFoodItems,
      deals: allDeals.map((c, index) => ({
        ...c,
        data: c.foods,
        index: dataList?.length > 0 ? index + 1 : index
      }))
    }
  }

  // Handle search
  useEffect(() => {
    if (!data?.restaurant) return
    const deals = data?.restaurant?.categories?.map((c, index) => ({
      ...c,
      data: c.foods,
      index: dataList?.length > 0 ? index + 1 : index
    }))

    if (search === '') {
      const filteredData = []
      deals?.forEach((category) => {
        category.data?.forEach((foodItem) => {
          filteredData.push(foodItem)
        })
      })
      setFilterData(filteredData)
      setShowSearchResults(false)
    } else if (deals) {
      const escapedSearchText = escapeRegExp(search)
      const regex = new RegExp(escapedSearchText, 'i')
      const filteredData = []

      deals.forEach((category) => {
        category.data?.forEach((foodItem) => {
          const titleMatch = (foodItem?.title || '').search(regex) >= 0
          const descriptionMatch =
            (foodItem?.description || '').search(regex) >= 0
          if (titleMatch || descriptionMatch) {
            filteredData.push(foodItem)
          }
        })
      })
      setFilterData(filteredData)
      setShowSearchResults(true)
    }
  }, [search, searchOpen, data, dataList?.length])

  // Check restaurant availability
  useEffect(() => {
    if (
      data?.restaurant &&
      (!data.restaurant.isAvailable || !isOpen(data.restaurant))
    ) {
      Alert.alert(
        '',
        t('restaurantClosed'),
        [
          {
            text: t('backToRestaurants'),
            onPress: () => navigation?.goBack?.(),
            style: 'cancel'
          },
          {
            text: t('seeMenu'),
            onPress: () => {}
          }
        ],
        { cancelable: false }
      )
    }
  }, [data, navigation, t])

  // Search handlers
  const searchHandler = () => {
    const { merged_food_items: mergedItems } = processCategories(data?.restaurant)
    setSelectedPrntCtg(mergedItems?.[0]?.parentCategoryTitle || '')
    setSelectedSubCtg(mergedItems?.[0]?.subCategoryTitle || '')
    setSearchOpen(!searchOpen)
    setShowSearchResults(!showSearchResults)
  }

  const searchPopupHandler = () => {
    setSearchOpen(!searchOpen)
    setSearch('')
  }

  return {
    selectedLabel,
    setSelectedLabel,
    buttonClicked,
    setButtonClicked,
    relatedSubCategories,
    setRelatedSubCategories,
    searchOpen,
    search,
    setSearch,
    filterData,
    setFilterData,
    showSearchResults,
    setShowSearchResults,
    selectedSubCtg,
    setSelectedSubCtg,
    selectedPrntCtg,
    setSelectedPrntCtg,
    dataList,
    subCategoriesLoading,
    searchHandler,
    searchPopupHandler,
    processCategories,
    fetchFoodDetails
  }
}
