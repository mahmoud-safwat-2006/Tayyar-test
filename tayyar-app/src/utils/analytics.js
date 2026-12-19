import { useCallback, useEffect, useMemo } from 'react'
import useEnvVars from '../../environment'
import * as amplitude from '@amplitude/analytics-react-native'

let initializedApiKey = null

const EVENTS = Object.freeze({
  USER_LOGGED_IN: 'USER_LOGGED_IN',
  USER_CREATED_ACCOUNT: 'USER_CREATED_ACCOUNT',
  USER_LOGGED_OUT: 'USER_LOGGED_OUT',
  USER_RECONNECTED: 'USER_RECONNECTED',
  ADD_TO_CART: 'ADD_TO_CART',
  NAVIGATE_TO_CART: 'NAVIGATE_TO_CART',
  OPENED_RESTAURANT_ITEM: 'OPENED_RESATURANT_ITEM',
  NAVIGATE_TO_ORDER_DETAIL: 'NAVIGATE_TO_ORDER_DETAIL',
  ORDER_PLACED: 'ORDER_PLACED',
  NAVIGATE_TO_MAIN: 'NAVIGATE_TO_MAIN',
  NAVIGATE_TO_ABOUT: 'NAVIGATE_TO_ABOUT',
  NAVIGATE_TO_ADDRESS: 'NAVIGATE_TO_ADDRESS',
  NAVIGATE_TO_CARTADDRESS: 'NAVIGATE_TO_CARTADDRESS',
  NAVIGATE_TO_CHAT: 'NAVIGATE_TO_CHAT',
  NAVIGATE_TO_COUPON: 'NAVIGATE_TO_COUPON',
  NAVIGATE_TO_CURRENTLOCATION: 'NAVIGATE_TO_CURRENTLOCATION',
  NAVIGATE_TO_EDITADDRESS: 'NAVIGATE_TO_EDITADDRESS',
  NAVIGATE_TO_FAVOURITES: 'NAVIGATE_TO_FAVOURITES',
  NAVIGATE_TO_FORGOTPASSWORD: 'NAVIGATE_TO_FORGOTPASSWORD',
  NAVIGATE_TO_FULLMAP: 'NAVIGATE_TO_FULLMAP',
  NAVIGATE_TO_HELP: 'NAVIGATE_TO_HELP',
  NAVIGATE_TO_HELPBROWSER: 'NAVIGATE_TO_HELPBROWSER',
  NAVIGATE_TO_MYORDERS: 'NAVIGATE_TO_MYORDERS',
  NAVIGATE_TO_NEWADDRESS: 'NAVIGATE_TO_NEWADDRESS',
  NAVIGATE_TO_PAYMENT: 'NAVIGATE_TO_PAYMENT',
  NAVIGATE_TO_PAYPAL: 'NAVIGATE_TO_PAYPAL',
  NAVIGATE_TO_PROFILE: 'NAVIGATE_TO_PROFILE',
  NAVIGATE_TO_RATEANDREVIEW: 'NAVIGATE_TO_RATEANDREVIEW',
  NAVIGATE_TO_REORDER: 'NAVIGATE_TO_REORDER',
  NAVIGATE_TO_RESTAURANTS: 'NAVIGATE_TO_RESTAURANTS',
  NAVIGATE_TO_SELECTLOCATION: 'NAVIGATE_TO_SELECTLOCATION',
  NAVIGATE_TO_SETTINGS: 'NAVIGATE_TO_SETTINGS',
  NAVIGATE_TO_STRIPE: 'NAVIGATE_TO_STRIPE',
  NAVIGATE_TO_TIPS: 'NAVIGATE_TO_TIPS',
  NAVIGATE_TO_FAQS: 'NAVIGATE_TO_FAQS'
})

const Analytics = () => {
  const { AMPLITUDE_API_KEY } = useEnvVars()
  const apiKey = AMPLITUDE_API_KEY

  const initialize = useCallback(async() => {
    try {
      if (!apiKey || initializedApiKey === apiKey) {
        return
      }
      const initResult = amplitude.init(apiKey, undefined, {
        migrateLegacyData: false,
        trackingOptions: {
          adid: false,
          appSetId: false,
          carrier: false,
          deviceManufacturer: false,
          deviceModel: false,
          idfv: false,
          ipAddress: false,
          language: false,
          osName: false,
          osVersion: false,
          platform: false
        }
      })
      if (initResult?.promise) {
        await initResult.promise
      }
      initializedApiKey = apiKey
    } catch (error) {
      // eslint-disable-next-line no-undef
      if (__DEV__) {
        console.warn('Amplitude init error:', error?.message ?? error)
      }
    }
  }, [apiKey])

  const identify = useCallback(async(options, userId) => {
    try {
      await initialize()
      if (!apiKey || initializedApiKey !== apiKey) return

      if (userId) {
        amplitude.setUserId(String(userId))
      }

      if (options && typeof options === 'object') {
        const identifyObj = new amplitude.Identify()
        Object.entries(options).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            identifyObj.set(key, value)
          }
        })
        await amplitude.identify(identifyObj)?.promise
      }
    } catch {
      // Ignore analytics errors to avoid disrupting user flows.
    }
  }, [apiKey, initialize])

  const track = useCallback(async(event, options) => {
    try {
      await initialize()
      if (!apiKey || initializedApiKey !== apiKey) return

      if (options) {
        await amplitude.track(event, options)?.promise
      } else {
        await amplitude.track(event)?.promise
      }
    } catch {
      // Ignore analytics errors to avoid disrupting user flows.
    }
  }, [apiKey, initialize])

  useEffect(() => {
    initialize()
  }, [initialize])

  return useMemo(() => ({
    events: EVENTS,
    initialize,
    identify,
    track
  }), [initialize, identify, track])
}

export default Analytics
