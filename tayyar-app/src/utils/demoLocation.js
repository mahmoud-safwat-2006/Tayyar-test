export const calculateZoneCentroid = (coordinates) => {
  const points = coordinates?.[0]

  if (!Array.isArray(points) || !points.length) return null

  let x = 0
  let y = 0
  let area = 0

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i]
    const p1 = points[i + 1]
    if (!Array.isArray(p0) || !Array.isArray(p1)) continue

    const x0 = Number(p0[0])
    const y0 = Number(p0[1])
    const x1 = Number(p1[0])
    const y1 = Number(p1[1])
    if (![x0, y0, x1, y1].every(Number.isFinite)) continue

    const a = x0 * y1 - x1 * y0
    area += a
    x += (x0 + x1) * a
    y += (y0 + y1) * a
  }

  area /= 2

  if (Math.abs(area) < 1e-12) {
    const [longitude, latitude] = Array.isArray(points[0]) ? points[0] : []
    const latNum = Number(latitude)
    const lngNum = Number(longitude)
    if (Number.isFinite(latNum) && Number.isFinite(lngNum)) {
      return { latitude: latNum, longitude: lngNum }
    }
    return null
  }

  const latitude = y / (6 * area)
  const longitude = x / (6 * area)

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null
  }

  return {
    latitude,
    longitude
  }
}

export const buildDemoLocationFromZone = (zone) => {
  if (!zone?._id) return null

  const centroid = calculateZoneCentroid(zone?.location?.coordinates)
  if (!centroid) return null

  return {
    _id: `demo-zone:${zone._id}`,
    label: 'Demo Address',
    deliveryAddress: `${zone.title || 'Demo'} delivery zone`,
    details: 'Customer demo mode default address',
    city: zone.title || 'Demo',
    latitude: centroid.latitude,
    longitude: centroid.longitude,
    isDemoDefaultLocation: true,
    demoZoneId: zone._id
  }
}
