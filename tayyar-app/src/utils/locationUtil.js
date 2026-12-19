export const isPointInPolygon = (point, polygon) => {
  if (!point || !Array.isArray(polygon) || polygon.length < 3) return false

  const x = Number(point.longitude)
  const y = Number(point.latitude)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false

  let inside = false

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const ptI = polygon[i]
    const ptJ = polygon[j]
    if (!Array.isArray(ptI) || !Array.isArray(ptJ)) continue

    const xi = ptI[0]
    const yi = ptI[1]
    const xj = ptJ[0]
    const yj = ptJ[1]

    const intersect =
      (yi > y) !== (yj > y) &&
      x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

export const checkLocationInCities = (currentLocation, cities) => {
  if (!currentLocation || !Array.isArray(cities)) return null

  for (const city of cities) {
    if (city?.location?.coordinates?.[0]) {
      const isInside = isPointInPolygon(
        currentLocation,
        city.location.coordinates[0]
      )

      if (isInside) {
        return city
      }
    }
  }
  return null
}
