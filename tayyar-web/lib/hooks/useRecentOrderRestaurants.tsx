"use client";

// useQuery
import { useQuery } from "@apollo/client";
// queries
import { RECENT_ORDER_RESTAURANTS } from "@/lib/api/graphql";
// context
import { useUserAddress } from "@/lib/context/address/address.context";
// interfaces
import {
  IRecentOrderedRestaurantsData,
  IRestaurant,
} from "@/lib/utils/interfaces";

const DEFAULT_LATITUDE = 31.0409;
const DEFAULT_LONGITUDE = 31.3785;

function useRecentOrderRestaurants(enabled = true) {
  const addressContext = useUserAddress();
  const coordinates = addressContext?.userAddress?.location?.coordinates;

  const rawLng = Number(coordinates?.[0]);
  const rawLat = Number(coordinates?.[1]);
  const hasValidCoordinates =
    Number.isFinite(rawLat) &&
    Number.isFinite(rawLng) &&
    !(rawLat === 0 && rawLng === 0);

  const latitude = hasValidCoordinates ? rawLat : DEFAULT_LATITUDE;
  const longitude = hasValidCoordinates ? rawLng : DEFAULT_LONGITUDE;

  const { loading, data, error } = useQuery<IRecentOrderedRestaurantsData>(
    RECENT_ORDER_RESTAURANTS,
    {
      variables: {
        latitude,
        longitude,
      },
      fetchPolicy: "cache-and-network",
      skip: !enabled,
    },
  );

  const queryData: IRestaurant[] = data?.recentOrderRestaurantsPreview || [];

  return {
    queryData,
    loading,
    error,
  };
}

export default useRecentOrderRestaurants;