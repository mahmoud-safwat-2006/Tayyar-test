"use client";

import { type FC, useEffect, useMemo, useRef } from "react";
import { GoogleMap, Marker, useLoadScript } from "@react-google-maps/api";
import { useRouter } from "next/navigation";
import Loader from "./Loader";
import DisplayError from "./DisplayError";
import "./map.css";
import { darkMapStyle } from "@/lib/utils/mapStyles/mapStyle";
import { useTheme } from "@/lib/providers/ThemeProvider";

interface MapRestaurantItem {
  _id: string;
  name: string;
  location: { coordinates: [number, number] };
  image: string;
  address: string;
  shopType?: string;
  slug?: string;
}

interface MapProps {
  apiKey: string;
  data: MapRestaurantItem[];
  center: { lat: number; lng: number } | null;
}

const MANSOURA_DAKAHLIA_CENTER = { lat: 31.0409, lng: 31.3785 };
const MAP_CONTAINER_STYLE = { width: "100%", height: "100vh" };

function getSafeIconUrl(rawUrl: string): string | undefined {
  if (!rawUrl) return undefined;
  if (rawUrl.startsWith("/")) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.href
      : undefined;
  } catch {
    return undefined;
  }
}

const Map: FC<MapProps> = ({ apiKey, data, center }) => {
  const router = useRouter();
  const mapRef = useRef<google.maps.Map | null>(null);
  const { theme } = useTheme();

  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: apiKey,
  });

  const defaultCenter = useMemo(() => {
    const firstCoords = data?.[0]?.location?.coordinates;
    if (Array.isArray(firstCoords) && firstCoords.length === 2) {
      const lat = Number(firstCoords[1]);
      const lng = Number(firstCoords[0]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }
    return MANSOURA_DAKAHLIA_CENTER;
  }, [data]);

  const mapOptions = useMemo<google.maps.MapOptions>(
    () => ({
      zoomControl: false,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      cameraControl: false,
      gestureHandling: "auto",
      disableDefaultUI: theme === "dark",
      styles: theme === "dark" ? darkMapStyle : undefined,
    }),
    [theme]
  );

  const getRedirectUrl = (item: MapRestaurantItem) => {
    const baseSegment = item.shopType === "restaurant" ? "restaurant" : "store";
    const safeSlug = encodeURIComponent(item.slug || item._id);
    const safeId = encodeURIComponent(item._id);
    return `/${baseSegment}/${safeSlug}/${safeId}`;
  };

  useEffect(() => {
    if (
      center &&
      Number.isFinite(center.lat) &&
      Number.isFinite(center.lng) &&
      mapRef.current
    ) {
      mapRef.current.panTo(center);
    }
  }, [center]);

  if (loadError) return <DisplayError />;
  if (!isLoaded) return <Loader message="Loading Map" />;

  return (
    <GoogleMap
      zoom={12}
      center={center || defaultCenter}
      mapContainerStyle={MAP_CONTAINER_STYLE}
      options={mapOptions}
      onLoad={(map) => {
        mapRef.current = map;
      }}
    >
      {data.map((restaurant) => {
        const coords = restaurant.location?.coordinates;
        if (!Array.isArray(coords) || coords.length !== 2) {
          return null;
        }

        const lat = Number(coords[1]);
        const lng = Number(coords[0]);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          return null;
        }

        const iconUrl = getSafeIconUrl(restaurant.image);

        return (
          <Marker
            key={restaurant._id}
            position={{ lat, lng }}
            icon={
              iconUrl
                ? {
                    url: iconUrl,
                    scaledSize: new window.google.maps.Size(50, 50),
                  }
                : undefined
            }
            label={{
              text: restaurant.name,
              color: theme === "dark" ? "#f9fafb" : "#333",
              fontSize: "12px",
              fontWeight: "bold",
              className: "map-view-marker-label",
            }}
            title={restaurant.name}
            onClick={() => router.push(getRedirectUrl(restaurant))}
          />
        );
      })}
    </GoogleMap>
  );
};

export default Map;