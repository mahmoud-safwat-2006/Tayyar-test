import {
  ApolloClient,
  ApolloLink,
  createHttpLink,
  InMemoryCache,
  NormalizedCacheObject,
  Observable,
  Operation,
  split,
} from "@apollo/client";
import { onError } from "@apollo/client/link/error";
import { WebSocketLink } from "@apollo/client/link/ws";
import {
  getMainDefinition,
  offsetLimitPagination,
} from "@apollo/client/utilities";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { Platform } from "react-native";
import { SubscriptionClient } from "subscriptions-transport-ws";
import { Subscription } from "zen-observable-ts";

import { RiderEnvironment } from "@/environment";
import PublicAccessTokenService, {
  RIDER_PUBLIC_ACCESS_USER_AGENT,
} from "@/lib/services/public-access-token.service";
import { getSecureItem, removeSecureItem } from "@/lib/services/secure-storage";
import { IRestaurantLocation } from "@/lib/utils/interfaces";
import { calculateDistance } from "@/lib/utils/methods/custom-functions";
import {
  isInvalidRiderSessionError,
  publishSessionInvalidation,
} from "@/lib/utils/session";

interface SetupApolloOptions {
  environment: RiderEnvironment;
  riderIdKey: string;
  tokenKey: string;
}

export interface ApolloRuntime {
  client: ApolloClient<NormalizedCacheObject>;
  dispose: () => void;
}

const LANGUAGE_STORAGE_KEY = "tayyar-language";

const getRequestLocale = async (): Promise<"en" | "ar"> => {
  try {
    const stored =
      (await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)) ??
      (await AsyncStorage.getItem("lang"));
    return stored?.toLowerCase().startsWith("ar") ? "ar" : "en";
  } catch {
    return "en";
  }
};

function createCache() {
  return new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          _id: {
            keyArgs: ["string"],
          },
          orders: offsetLimitPagination(),
        },
      },
      Category: {
        fields: {
          foods: {
            merge(_existing, incoming) {
              return incoming;
            },
          },
        },
      },
      Food: {
        fields: {
          variations: {
            merge(_existing, incoming) {
              return incoming;
            },
          },
        },
      },
      Item: {
        fields: {
          image: {
            read(existing = null) {
              return existing;
            },
          },
        },
      },
      RestaurantPreview: {
        fields: {
          distanceWithCurrentLocation: {
            read(_existing: IRestaurantLocation, { variables, readField }) {
              const restaurantLocation: IRestaurantLocation | undefined =
                readField("location");
              const firstPoint = restaurantLocation?.coordinates?.[0]?.[0];
              const restLng = firstPoint?.[0];
              const restLat = firstPoint?.[1];
              const userLat = variables?.latitude;
              const userLng = variables?.longitude;

              if (
                typeof restLng !== "number" ||
                typeof restLat !== "number" ||
                typeof userLat !== "number" ||
                typeof userLng !== "number"
              ) {
                return undefined;
              }

              return calculateDistance(restLng, restLat, userLat, userLng);
            },
          },
        },
      },
    },
  });
}

export default function setupApollo({
  environment,
  riderIdKey,
  tokenKey,
}: SetupApolloOptions): ApolloRuntime {
  const { GRAPHQL_URL, PUBLIC_ACCESS_REQUIRED, WS_GRAPHQL_URL } = environment;
  const cache = createCache();
  const httpLink = createHttpLink({ uri: GRAPHQL_URL });

  let isDisposed = false;
  let isAuthRedirecting = false;
  let authRedirectTimer: ReturnType<typeof setTimeout> | null = null;

  const handleInvalidSession = async () => {
    if (isDisposed || isAuthRedirecting) return;
    isAuthRedirecting = true;

    try {
      const subscriberCount = publishSessionInvalidation({
        riderIdKey,
        tokenKey,
      });

      // Queries normally run inside AuthProvider, whose subscriber performs a
      // full logout. Keep this fallback for startup/runtime edge cases where an
      // authenticated request fails before that provider has mounted.
      if (subscriberCount === 0 && !isDisposed) {
        await Promise.all([
          removeSecureItem(tokenKey),
          removeSecureItem(riderIdKey),
        ]);
        try {
          router.replace("/login");
        } catch {
          // Ignore navigation errors if router is not mounted yet
        }
      }
    } finally {
      authRedirectTimer = setTimeout(() => {
        isAuthRedirecting = false;
        authRedirectTimer = null;
      }, 1000);
    }
  };

  const wsClient = new SubscriptionClient(
    WS_GRAPHQL_URL,
    {
      reconnect: true,
      lazy: true,
      connectionParams: async () => {
        const [token, locale] = await Promise.all([
          getSecureItem(tokenKey),
          getRequestLocale(),
        ]);

        const headers: Record<string, string> = {
          authorization: token ? `Bearer ${token}` : "",
          "x-platform": Platform.OS,
          "accept-language": locale,
          "user-agent": RIDER_PUBLIC_ACCESS_USER_AGENT,
        };

        if (PUBLIC_ACCESS_REQUIRED) {
          const nonce = PublicAccessTokenService.getNonce();
          let publicToken: string | null = null;
          try {
            publicToken = await PublicAccessTokenService.getToken(client);
          } catch {
            publicToken = null;
          }
          headers["bop-auth"] = publicToken ? `Bearer ${publicToken}` : "";
          headers.nonce = nonce || "";
        }

        return headers;
      },
      connectionCallback: (error) => {
        if (error && __DEV__) {
          console.warn("WebSocket connection error");
        }
      },
    },
    WebSocket,
  );

  const request = async (operation: Operation) => {
    const existingHeaders =
      (operation.getContext().headers as Record<string, string> | undefined) ??
      {};
    const [token, locale] = await Promise.all([
      getSecureItem(tokenKey),
      getRequestLocale(),
    ]);

    const headers: Record<string, string> = {
      authorization: token ? `Bearer ${token}` : "",
      "x-platform": Platform.OS,
      "accept-language": locale,
      "user-agent": RIDER_PUBLIC_ACCESS_USER_AGENT,
      ...existingHeaders,
    };

    const skipPublicAuth = Boolean(existingHeaders["x-skip-public-auth"]);
    if (PUBLIC_ACCESS_REQUIRED && !skipPublicAuth) {
      const publicToken = await PublicAccessTokenService.getToken(client);
      headers["bop-auth"] = publicToken ? `Bearer ${publicToken}` : "";
      headers.nonce = PublicAccessTokenService.getNonce() || "";
    }

    operation.setContext({ headers });
  };

  const requestLink = new ApolloLink(
    (operation, forward) =>
      new Observable((observer) => {
        let handle: Subscription | undefined;
        let isCancelled = false;

        void request(operation)
          .then(() => {
            if (isCancelled || isDisposed) return;
            handle = forward(operation).subscribe({
              next: observer.next.bind(observer),
              error: observer.error.bind(observer),
              complete: observer.complete.bind(observer),
            });
          })
          .catch((error) => {
            if (!isCancelled) {
              observer.error(error);
            }
          });

        return () => {
          isCancelled = true;
          handle?.unsubscribe();
        };
      }),
  );

  const errorLink = onError(({ graphQLErrors, networkError, operation }) => {
    if (isDisposed) return;

    const hasInvalidSession = (graphQLErrors || []).some((error) =>
      isInvalidRiderSessionError(error, operation.operationName),
    );

    const hadUserAuthorization = Boolean(
      operation.getContext().headers?.authorization,
    );

    if (hasInvalidSession && hadUserAuthorization) {
      void handleInvalidSession();
    } else if (networkError && __DEV__) {
      console.warn("Network error while processing GraphQL request");
    }
  });

  const wsLink = new WebSocketLink(wsClient);
  const client = new ApolloClient({
    cache,
    link: ApolloLink.from([
      errorLink,
      requestLink,
      split(
        ({ query }) => {
          const definition = getMainDefinition(query);
          return (
            definition.kind === "OperationDefinition" &&
            definition.operation === "subscription"
          );
        },
        wsLink,
        httpLink,
      ),
    ]),
  });

  return {
    client,
    dispose: () => {
      isDisposed = true;
      isAuthRedirecting = false;
      if (authRedirectTimer) {
        clearTimeout(authRedirectTimer);
        authRedirectTimer = null;
      }
      wsClient.close(false, true);
      client.stop();
    },
  };
}