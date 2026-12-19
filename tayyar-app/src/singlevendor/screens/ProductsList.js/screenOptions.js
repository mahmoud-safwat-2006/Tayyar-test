import React from 'react'
import { AntDesign } from '@expo/vector-icons'
import styles from './Styles'

const navigationOptions = (props) => {
  return {
    title: null,
    headerRight: null,
    headerTransparent: true,
    headerStyle: {
      backgroundColor: 'transparent',
      elevation: 0,
      shadowOpacity: 0
    },
    headerLeft: () => (
      <AntDesign
        onPress={() => props?.navigation?.goBack?.()}
        name={props?.currentTheme?.isRTL ? 'arrowright' : 'arrowleft'}
        size={24}
        color={props?.iconColor}
        style={styles(props?.currentTheme).headerLeftIcon}
      />
    )
  }
}

export default navigationOptions
