import type { IOrderEta } from "../models/Order";

const EARTH_RADIUS_KM = 6371;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(3));
}

export function isPointInPolygon(lng: number, lat: number, polygonRings?: number[][][]): boolean {
  if (!polygonRings || polygonRings.length === 0) return false;
  const ring = polygonRings[0];
  if (!ring || ring.length < 3) return false;

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function calculateDeliveryFee(
  distanceKm: number,
  deliveryRate: number,
  costType = "perKM",
  minFee = 15,
): number {
  if (costType === "fixed") {
    return Math.max(deliveryRate, minFee);
  }
  const raw = Math.ceil(Math.max(distanceKm, 1) * (deliveryRate || 5));
  return Math.max(minFee, raw);
}

export function buildOrderEta(params: {
  orderStatus: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  prepMinutes?: number;
}): IOrderEta {
  const now = Date.now();
  const distanceKm = haversineDistanceKm(
    params.originLat,
    params.originLng,
    params.destLat,
    params.destLng,
  );
  const travelSeconds = Math.max(300, Math.round((distanceKm / 28) * 3600));
  const prepSeconds = (params.prepMinutes ?? 20) * 60;
  const totalSeconds =
    params.orderStatus === "PICKED" || params.orderStatus === "ASSIGNED"
      ? travelSeconds
      : prepSeconds + travelSeconds;

  const readyAt = new Date(now + prepSeconds * 1000).toISOString();
  const etaAt = new Date(now + totalSeconds * 1000).toISOString();
  const windowEndAt = new Date(now + (totalSeconds + 600) * 1000).toISOString();

  return {
    phase: params.orderStatus,
    source: "tayyar-geo-engine",
    readyAt,
    baseArrivalAt: etaAt,
    estimatedArrivalAt: etaAt,
    windowStartAt: etaAt,
    windowEndAt,
    durationSeconds: totalSeconds,
    distanceMeters: Math.round(distanceKm * 1000),
    encodedPolyline: "",
    origin: { latitude: params.originLat, longitude: params.originLng },
    destination: { latitude: params.destLat, longitude: params.destLng },
    calculatedAt: new Date(now).toISOString(),
    lastLocationAt: new Date(now).toISOString(),
    version: 1,
  };
}
