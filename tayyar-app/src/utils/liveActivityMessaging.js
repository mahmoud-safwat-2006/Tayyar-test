import messaging from '@react-native-firebase/messaging'
import { AppState, NativeModules, Platform } from 'react-native'

import LiveActivityService from './liveActivityService'

const devLog = (message, details) => {
  // eslint-disable-next-line no-undef
  if (__DEV__) {
    if (details !== undefined) {
      console.log(message, details)
    } else {
      console.log(message)
    }
  }
}

const handleMessage = async(message) => {
  if (
    Platform.OS !== 'android' ||
    message?.data?.type !== 'live_activity_update'
  ) {
    return
  }
  const orderData = message.data.orderData
  devLog('[LiveActivity] received Android activity update', {
    messageId: message.messageId,
    hasOrderData: typeof orderData === 'string'
  })
  if (
    typeof orderData !== 'string' ||
    !NativeModules.ActivityController?.updateLiveActivity
  ) {
    return
  }
  try {
    await NativeModules.ActivityController.updateLiveActivity(orderData)
    devLog('[LiveActivity] applied Android activity update')
  } catch (error) {
    devLog('[LiveActivity] failed Android activity update', error?.message ?? error)
    return
  }
  try {
    const payload = JSON.parse(orderData)
    if (payload.terminal === true || payload.terminal === 'true') {
      devLog('[LiveActivity] received terminal Android activity update', {
        status: payload.status
      })
      await LiveActivityService.clearAndroidSession()
    }
  } catch {
    // Native validation owns malformed payload handling.
  }
}

export const registerLiveActivityBackgroundHandler = () => {
  if (Platform.OS === 'android') {
    devLog('[LiveActivity] registering Android background handler')
    messaging().setBackgroundMessageHandler(handleMessage)
  }
}

export const registerLiveActivityForegroundHandler = () => {
  if (Platform.OS !== 'android') return () => {}
  devLog('[LiveActivity] registering Android foreground handlers')
  const reregister = () =>
    messaging()
      .getToken()
      .then(LiveActivityService.reregisterAndroidSession)
      .catch(() => {})

  reregister()
  const unsubscribeMessage = messaging().onMessage(handleMessage)
  const unsubscribeToken = messaging().onTokenRefresh((token) => {
    devLog('[LiveActivity] Android FCM token refreshed')
    LiveActivityService.reregisterAndroidSession(token).catch(() => {})
  })
  const appStateSubscription = AppState.addEventListener(
    'change',
    (nextState) => {
      if (nextState === 'active') reregister()
    }
  )
  return () => {
    devLog('[LiveActivity] removing Android foreground handlers')
    unsubscribeMessage()
    unsubscribeToken()
    appStateSubscription.remove()
  }
}
