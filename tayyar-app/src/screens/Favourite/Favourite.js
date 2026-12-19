import React, { useCallback, useContext, useEffect, useLayoutEffect } from 'react'
import { FlatList, Platform, StatusBar, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { useQuery } from '@apollo/client'
import gql from 'graphql-tag'
import { HeaderBackButton } from '@react-navigation/elements'
import { MaterialIcons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { FavouriteRestaurant } from '../../apollo/queries'
import Spinner from '../../components/Spinner/Spinner'
import { LocationContext } from '../../context/Location'
import ThemeContext from '../../ui/ThemeContext/ThemeContext'
import { scale } from '../../utils/scaling'
import { theme } from '../../utils/themeColors'
import styles from './styles'
import Analytics from '../../utils/analytics'
import navigationService from '../../routes/navigationService'
import ErrorView from '../../components/ErrorView/ErrorView'
import EmptyView from '../../components/EmptyView/EmptyView'
import NewRestaurantCard from '../../components/Main/RestaurantCard/NewRestaurantCard'
import { isOpen } from '../../utils/customFunctions'
import useNetworkStatus from '../../utils/useNetworkStatus'

const RESTAURANTS = gql`
  ${FavouriteRestaurant}
`

function Favourite() {
  const analytics = Analytics()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.dir() === 'rtl'
  const navigation = useNavigation()
  const themeContext = useContext(ThemeContext)
  const currentTheme = theme[themeContext?.ThemeValue]
  const { location } = useContext(LocationContext)
  const { isConnected: connect } = useNetworkStatus()

  const { data, refetch, networkStatus, loading, error } = useQuery(
    RESTAURANTS,
    {
      variables: {
        longitude: location?.longitude ?? null,
        latitude: location?.latitude ?? null
      },
      fetchPolicy: 'network-only',
      errorPolicy: 'all'
    }
  )

  useEffect(() => {
    async function track() {
      try {
        if (analytics?.events?.NAVIGATE_TO_FAVOURITES) {
          await analytics.track(analytics.events.NAVIGATE_TO_FAVOURITES)
        }
      } catch (e) {
        // Ignore analytics failures
      }
    }
    track()
  }, [analytics])

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'android') {
        StatusBar.setBackgroundColor(currentTheme.menuBar)
      }
      StatusBar.setBarStyle(
        themeContext?.ThemeValue === 'Dark' ? 'light-content' : 'dark-content'
      )
    }, [currentTheme.menuBar, themeContext?.ThemeValue])
  )

  useEffect(() => {
    if (__DEV__ && error) {
      console.error('Error fetching favourite restaurants:', error)
    }
  }, [error])

  useLayoutEffect(() => {
    navigation.setOptions({
      title: t('titleFavourite'),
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
              <MaterialIcons
                name={isRTL ? 'arrow-forward' : 'arrow-back'}
                size={25}
                color={currentTheme.newFontcolor}
              />
            </View>
          )}
          onPress={() => {
            navigationService.goBack()
          }}
        />
      )
    })
  }, [
    navigation,
    t,
    isRTL,
    currentTheme.newFontcolor,
    currentTheme.newheaderBG
  ])

  if (connect === false) return <ErrorView refetchFunctions={[refetch]} />

  const emptyView = () => (
    <EmptyView
      title='titleEmptyFav'
      description='emptyFavDesc'
      buttonText='emptyFavBtn'
    />
  )

  if (loading) {
    return (
      <Spinner
        backColor={currentTheme.themeBackground}
        spinnerColor={currentTheme.main}
      />
    )
  }

  const favouriteRestaurants =
    data?.userFavourite?.filter((item) => item !== null) || []

  if (error && favouriteRestaurants.length === 0) {
    return <ErrorView refetchFunctions={[refetch]} />
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles(currentTheme).flex}>
      <FlatList
        data={favouriteRestaurants}
        keyExtractor={(item, index) => item?._id || String(index)}
        showsVerticalScrollIndicator={false}
        refreshing={networkStatus === 4}
        onRefresh={() => networkStatus === 7 && refetch()}
        contentContainerStyle={styles(currentTheme).contentContainer}
        ListEmptyComponent={emptyView}
        ListHeaderComponent={null}
        renderItem={({ item }) => {
          if (!item) return null

          return (
            <NewRestaurantCard
              {...item}
              reviewAverage={item.reviewAverage}
              reviewCount={item.reviewCount}
              isCategories
              fullWidth
              isOpen={item?.openingTimes ? isOpen(item) : true}
              isAvailable={item?.isAvailable ?? true}
            />
          )
        }}
      />
    </SafeAreaView>
  )
}

export default Favourite
