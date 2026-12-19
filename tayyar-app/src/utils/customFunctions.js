import { DAYS, ORDER_STATUS_ENUM } from './enums'

function calculateDistance(latS, lonS, latD, lonD) {
  const coords = [latS, lonS, latD, lonD].map(Number)
  if (!coords.every(Number.isFinite)) return 0

  const [nLatS, nLonS, nLatD, nLonD] = coords
  const R = 6371 // km
  const dLat = toRad(nLatD - nLatS)
  const dLon = toRad(nLonD - nLonS)
  const lat1 = toRad(nLatS)
  const lat2 = toRad(nLatD)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// Converts numeric degrees to radians
function toRad(Value) {
  return (Value * Math.PI) / 180
}

const calulateRemainingTime = (order) => {
  if (order?.orderStatus === ORDER_STATUS_ENUM.PENDING) return 0
  const target = order?.eta?.estimatedArrivalAt || order?.completionTime
  if (!target) return 0
  const targetDate = new Date(target)
  if (Number.isNaN(targetDate.getTime())) return 0
  const remainingTime = Math.ceil((targetDate.getTime() - Date.now()) / 60000)

  return remainingTime > 0 ? remainingTime : 0
}

const calculateDaysAgo = (timestamp) => {
  const numericTs = Number(timestamp)
  if (!Number.isFinite(numericTs)) return ''

  const currentDate = new Date()
  const pastDate = new Date(numericTs)
  const timeDifference = currentDate - pastDate

  const seconds = Math.floor(timeDifference / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  const months = Math.floor(days / 30)
  const years = Math.floor(months / 12)

  if (seconds < 60) return 'Just now'
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`
  if (months < 12) return `${months} month${months > 1 ? 's' : ''} ago`
  return `${years} year${years > 1 ? 's' : ''} ago`
}

function groupAndCount(array = [], key) {
  const result = {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0
  }
  if (!Array.isArray(array)) return result

  return array.reduce((updated, item) => {
    const rawValue = Number(item?.[key])
    if (!Number.isFinite(rawValue)) return updated

    const bucket = rawValue === 0 ? 1 : Math.round(rawValue)
    if (bucket >= 1 && bucket <= 5) {
      updated[bucket] = (updated[bucket] || 0) + 1
    }

    return updated
  }, result)
}

function sortReviews(reviews = [], sortBy) {
  if (!Array.isArray(reviews)) return []
  const copy = [...reviews]

  if (sortBy === 'newest') {
    return copy.sort((a, b) => Number(b?.createdAt || 0) - Number(a?.createdAt || 0))
  }
  if (sortBy === 'highest') {
    return copy.sort((a, b) => Number(b?.rating || 0) - Number(a?.rating || 0))
  }
  if (sortBy === 'lowest') {
    return copy.sort((a, b) => Number(a?.rating || 0) - Number(b?.rating || 0))
  }
  return copy
}

function calculateAmount(costType, deliveryRate, distance) {
  const rate = Number(deliveryRate) || 0
  const dist = Number(distance) || 0
  return costType === 'fixed' ? rate : Math.ceil(dist) * rate
}

const isOpen = (restaurant) => {
  if (
    !Array.isArray(restaurant?.openingTimes) ||
    restaurant.openingTimes.length === 0 ||
    !restaurant?.isAvailable
  ) {
    return false
  }
  const date = new Date()
  const day = date.getDay()
  const hours = date.getHours()
  const minutes = date.getMinutes()
  const todaysTimings = restaurant.openingTimes.find((o) => o?.day === DAYS[day])
  if (!todaysTimings || !Array.isArray(todaysTimings.times)) return false

  // Check all time slots for today's timings
  return todaysTimings.times.some((t) => {
    if (!Array.isArray(t?.startTime) || !Array.isArray(t?.endTime)) return false
    const startHour = Number(t.startTime[0])
    const startMinute = Number(t.startTime[1])
    const endHour = Number(t.endTime[0])
    const endMinute = Number(t.endTime[1])
    if (![startHour, startMinute, endHour, endMinute].every(Number.isFinite)) {
      return false
    }

    const startTime = startHour * 60 + startMinute
    const endTime = endHour * 60 + endMinute
    const currentTime = hours * 60 + minutes

    return currentTime >= startTime && currentTime <= endTime
  })
}

// Function to sort restaurants based on their open status
const sortRestaurantsByOpenStatus = (restaurants = []) => {
  if (!Array.isArray(restaurants)) return []
  return [...restaurants].sort((a, b) => {
    const isOpenA = isOpen(a) ? 1 : 0
    const isOpenB = isOpen(b) ? 1 : 0
    return isOpenB - isOpenA
  })
}

const truncateText = (limit, text) => {
  if (typeof text !== 'string') return ''
  if (text.length <= limit) return text
  return text.slice(0, limit) + '...'
}

const getErrorMessage = (error) => {
  if (!error) return null

  // Check for the specific 429 status
  const status = error.networkError?.statusCode

  switch (status) {
    case 400:
      return 'Invalid request.'
    case 401:
      return 'Session expired. Please login.'
    case 403:
      return 'Access denied.'
    case 429:
      return 'Too many requests. Try later.'
    case 500:
      return 'Server error. Try again.'
    default:
      return 'Connection failed.'
  }
}

export {
  calculateDistance,
  calulateRemainingTime,
  calculateDaysAgo,
  groupAndCount,
  sortReviews,
  calculateAmount,
  isOpen,
  sortRestaurantsByOpenStatus,
  truncateText,
  getErrorMessage
}
