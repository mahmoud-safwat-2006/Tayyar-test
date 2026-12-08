"use client";

import { GoogleMap, Marker, Polyline } from "@react-google-maps/api";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import HomeIcon from "../../../../../assets/home_icon.png";
import RiderIcon from "../../../../../assets/rider_icon.png";
import StoreIcon from "../../../../../assets/rest_icon.png";
import { darkMapStyle } from "@/lib/utils/mapStyles/mapStyle";
import { useTheme } from "@/lib/providers/ThemeProvider";
import type {
  IOrderEta,
  IRiderTrackingLocation,
} from "@/lib/utils/interfaces/orders.interface";
import {
  decodePolyline,
  trimPolylineToRider,
} from "@/lib/utils/methods/order-eta";

interface IGoogleMapTrackingComponent {
  isLoaded: boolean;
  destination: { lat: number; lng: number };
  origin?: { lat: number; lng: number } | null;
  eta?: IOrderEta | null;
  riderLocation?: IRiderTrackingLocation | null;
  requireBackendRoute?: boolean;
  showStaticLoadingImage?: boolean;
}

const DEFAULT_CENTER = { lat: 31.0409, lng: 31.3785 };

function isValidLatLng(
  point?: { lat?: number; lng?: number } | null,
): point is { lat: number; lng: number } {
  if (!point) return false;
  const lat = Number(point.lat);
  const lng = Number(point.lng);
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function GoogleMapTrackingComponent({
  isLoaded,
  destination,
  origin,
  eta,
  riderLocation,
  requireBackendRoute = false,
  showStaticLoadingImage = true,
}: IGoogleMapTrackingComponent) {
  const t = useTranslations();
  const { theme } = useTheme();
  const [map, setMap] = useState<google.maps.Map | null>(null);

  const validDestination = useMemo(
    () => (isValidLatLng(destination) ? destination : null),
    [destination],
  );

  const validOrigin = useMemo(
    () => (isValidLatLng(origin) ? origin : null),
    [origin],
  );

  const riderCoordinate = useMemo(() => {
    if (!riderLocation) return null;
    const lat = Number(riderLocation.latitude);
    const lng = Number(riderLocation.longitude);
    return isValidLatLng({ lat, lng }) ? { lat, lng } : null;
  }, [riderLocation]);

  const route = useMemo(() => {
    const decoded = decodePolyline(eta?.encodedPolyline);
    const trimmed = trimPolylineToRider(decoded, riderLocation);
    if (trimmed.length > 1) return trimmed;
    if (requireBackendRoute || !validDestination) return [];
    if (riderCoordinate) return [riderCoordinate, validDestination];
    return validOrigin ? [validOrigin, validDestination] : [];
  }, [
    eta?.encodedPolyline,
    requireBackendRoute,
    riderCoordinate,
    riderLocation,
    validDestination,
    validOrigin,
  ]);

  const fitRoute = useCallback(() => {
    if (!map || typeof window === "undefined" || !window.google) return;
    const bounds = new window.google.maps.LatLngBounds();
    let hasPoint = false;

    route.forEach((point) => {
      if (isValidLatLng(point)) {
        bounds.extend(point);
        hasPoint = true;
      }
    });
    if (validOrigin) {
      bounds.extend(validOrigin);
      hasPoint = true;
    }
    if (validDestination) {
      bounds.extend(validDestination);
      hasPoint = true;
    }
    if (riderCoordinate) {
      bounds.extend(riderCoordinate);
      hasPoint = true;
    }

    if (hasPoint) {
      map.fitBounds(bounds, 48);
    }
  }, [map, riderCoordinate, route, validDestination, validOrigin]);

  useEffect(() => {
    fitRoute();
  }, [fitRoute]);

  if (!isLoaded) {
    return (
      <div
        className={`flex ${showStaticLoadingImage ? "h-64" : "h-80"} items-center justify-center rounded-b-2xl bg-gray-100 px-6 text-center dark:bg-gray-900`}
        aria-live="polite"
        aria-label={t("map_showing_delivery_route_alt")}
      >
        <div>
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-primary-color" />
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            {t("loading_map")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-b-2xl">
      <GoogleMap
        options={{
          styles: theme === "dark" ? darkMapStyle : undefined,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "greedy",
          draggable: true,
          scrollwheel: true,
          keyboardShortcuts: true,
        }}
        mapContainerStyle={{ width: "100%", height: "400px" }}
        center={
          riderCoordinate || validOrigin || validDestination || DEFAULT_CENTER
        }
        zoom={14}
        onLoad={setMap}
        onUnmount={() => setMap(null)}
      >
        {validDestination && (
          <Marker
            position={validDestination}
            icon={{
              url: HomeIcon.src,
              scaledSize: new window.google.maps.Size(40, 40),
            }}
          />
        )}
        {validOrigin && (
          <Marker
            position={validOrigin}
            icon={{
              url: StoreIcon.src,
              scaledSize: new window.google.maps.Size(40, 40),
            }}
          />
        )}
        {riderCoordinate && (
          <Marker
            position={riderCoordinate}
            icon={{
              url: RiderIcon.src,
              scaledSize: new window.google.maps.Size(40, 40),
            }}
          />
        )}
        {route.length > 1 && (
          <Polyline
            path={route}
            options={{
              strokeColor: "#5AC12F",
              strokeOpacity: 0.9,
              strokeWeight: 5,
              zIndex: 10,
            }}
          />
        )}
      </GoogleMap>
    </div>
  );
}

export default GoogleMapTrackingComponent;