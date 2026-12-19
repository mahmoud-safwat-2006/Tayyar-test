import React from 'react'
import { View } from 'react-native'
import { HeaderBackButton } from '@react-navigation/elements'
import { MaterialIcons } from '@expo/vector-icons'
import i18next from '../../../i18next'
import { scale } from '../../utils/scaling'
import navigationService from '../../routes/navigationService'
import styles from './style'

const navigationOptions = (headerText) => {
  const isRTL = i18next.dir() === 'rtl'

  return {
    headerTitle: i18next.t('titleOrders'),
    headerTitleAlign: 'center',
    headerRight: null,
    headerTitleContainerStyle: {
      marginTop: '1%',
      paddingLeft: scale(25),
      paddingRight: scale(25),
      height: '75%',
      borderRadius: scale(10),
      backgroundColor: 'black',
      borderWidth: 1,
      borderColor: 'white'
    },
    headerStyle: {
      backgroundColor: headerText
    },
    headerLeft: () => (
      <HeaderBackButton
        truncatedLabel=''
        backImage={() => (
          <View style={styles().backBtnContainer}>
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
