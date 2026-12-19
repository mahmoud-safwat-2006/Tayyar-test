import React from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { HeaderBackButton } from '@react-navigation/elements'
import { MaterialIcons } from '@expo/vector-icons'
import { scale } from '../../utils/scaling'
import navigationService from '../../routes/navigationService'
import styles from './styles'

const navigationOptions = () => {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.dir() === 'rtl'

  return {
    title: t('titleFavourite'),
    headerTitleAlign: 'center',
    headerRight: null,
    headerTitleContainerStyle: {
      paddingLeft: 20,
      paddingRight: 20,
      backgroundColor: 'black',
      borderWidth: 1,
      borderColor: 'white',
      borderRadius: scale(10),
      marginLeft: 0
    },
    headerStyle: {
      backgroundColor: '#F5F5F5',
      borderWidth: 1,
      borderColor: 'white',
      borderRadius: scale(10)
    },
    headerLeft: () => (
      <HeaderBackButton
        truncatedLabel=''
        backImage={() => (
          <View style={styles().backImageContainer}>
            <MaterialIcons
              name={isRTL ? 'arrow-forward' : 'arrow-back'}
              size={30}
              color='black'
            />
          </View>
        )}
        onPress={() => {
          navigationService.goBack()
        }}
      />
    )
  }
}

export default navigationOptions
