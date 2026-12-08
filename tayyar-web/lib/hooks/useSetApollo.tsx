import {
  ApolloClient,
  ApolloLink,
  concat,
  createHttpLink,
  InMemoryCache,
  NormalizedCacheObject,
  Observable,
  Operation,
  split,
} from "@apollo/client";
import { WebSocketLink } from "@apollo/client/link/ws";
import { getMainDefinition } from "@apollo/client/utilities";
import { SubscriptionClient } from "subscriptions-transport-ws";
import { Subscription } from "zen-observable-ts";
import { print } from "graphql";

import {
  initializeNonce,
  getNonce,
  storeMetricsToken,
  getMetricsToken,
  shouldRefreshToken,
} from "../utils/methods/security";
import { METRICS_GENERAL } from "../api/graphql/mutations/metrics";
import { getAccessToken, invalidateClientSession } from "../utils/methods/auth";
import { getModeEnvironment, useAppMode, type AppMode } from "@/lib/mode";

const refreshPromises = new Map<AppMode, Promise<string | null>>();
let isAuthRedirecting = false;

function getOperationMode(
  operation: Operation,
  fallbackMode: AppMode
): AppMode {
  return operation.getContext().appMode ?? fallbackMode;
}

function getSafeUserId(mode: AppMode): string {
  if (typeof window === "undefined") return "";
  try {
    return (
      window.localStorage.getItem(
        `@tayyar/${mode.toLowerCase()}/userId`
      ) ?? ""
    );
  } catch {
    return "";
  }
}

function handleInvalidSession(mode: AppMode): void {
  if (typeof window === "undefined" || isAuthRedirecting) return;
  invalidateClientSession(mode);
  if (window.location.pathname.startsWith("/auth/")) return;
  isAuthRedirecting = true;
  window.location.assign("/auth/login");
}

async function fetchMetricsToken(
  serverUrl: string,
  mode: AppMode
): Promise<string | null> {
  const existing = refreshPromises.get(mode);
  if (existing) return existing;

  const refreshPromise = (async () => {
    try {
      const nonce = getNonce(mode);
      const response = await fetch(serverUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          nonce: nonce || "",
        },
        body: JSON.stringify({
          query: print(METRICS_GENERAL),
        }),
      });

      if (!response.ok) return null;

      const result = await response.json();
      if (result?.data?.metricsGeneral) {
        const { experience, hehe } = result.data.metricsGeneral;
        storeMetricsToken(experience, hehe, mode);
        return experience;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromises.delete(mode);
    }
  })();

  refreshPromises.set(mode, refreshPromise);
  return refreshPromise;
}

const clientsByMode = new Map<AppMode, ApolloClient<NormalizedCacheObject>>();

export const getApolloClient = (
  mode: AppMode
): ApolloClient<NormalizedCacheObject> => {
  if (typeof window === "undefined") return createApolloClient(mode);
  let client = clientsByMode.get(mode);
  if (!client) {
    client = createApolloClient(mode);
    clientsByMode.set(mode, client);
  }
  return client;
};

export const useSetupApollo = (): ApolloClient<NormalizedCacheObject> => {
  const { mode } = useAppMode();
  return getApolloClient(mode);
};

function createApolloClient(
  mode: AppMode
): ApolloClient<NormalizedCacheObject> {
  const environment = getModeEnvironment(mode);
  const wsServerUrl = environment.websocketUrl;

  initializeNonce(mode);

  const cache = new InMemoryCache();

  const httpLink = createHttpLink({
    uri: (operation) =>
      getModeEnvironment(getOperationMode(operation, mode)).graphqlUrl,
  });

  const wsLink =
    typeof window !== "undefined" && wsServerUrl
      ? new WebSocketLink(
          new SubscriptionClient(wsServerUrl, {
            reconnect: true,
            timeout: 30000,
            lazy: true,
            inactivityTimeout: 30000,
            connectionParams: () => {
              const token = getAccessToken(mode);
              return {
                authorization: token ? `Bearer ${token}` : "",
              };
            },
          })
        )
      : null;

  const errorLink = new ApolloLink(
    (operation, forward) =>
      new Observable((observer) => {
        let subscription: Subscription | undefined;

        subscription = forward(operation).subscribe({
          next: observer.next.bind(observer),
          complete: observer.complete.bind(observer),
          error: (error) => {
            const graphQLErrors = error?.graphQLErrors ?? [];
            const hasInvalidSession =
              error?.networkError?.statusCode === 401 ||
              graphQLErrors.some(
                (graphQLError: { extensions?: { code?: string } }) =>
                  graphQLError.extensions?.code === "TOKEN_EXPIRED" ||
                  graphQLError.extensions?.code === "INVALID_TOKEN"
              );

            if (hasInvalidSession) {
              handleInvalidSession(getOperationMode(operation, mode));
            }

            observer.error(error);
          },
        });

        return () => subscription?.unsubscribe();
      })
  );

  const request = async (operation: Operation): Promise<void> => {
    const operationMode = getOperationMode(operation, mode);
    const operationServerUrl = getModeEnvironment(operationMode).graphqlUrl;
    initializeNonce(operationMode);

    const token = getAccessToken(operationMode);
    const userId = getSafeUserId(operationMode);
    const operationName = operation.operationName;

    if (
      operationName !== "MetricsGeneral" &&
      shouldRefreshToken(operationMode)
    ) {
      await fetchMetricsToken(operationServerUrl, operationMode);
    }

    const nonce = getNonce(operationMode);
    const metricsToken = getMetricsToken(operationMode);

    operation.setContext(({ headers = {} }: { headers?: Record<string, string> }) => ({
      headers: {
        ...headers,
        authorization: token ? `Bearer ${token}` : "",
        nonce: nonce || "",
        "bop-auth": metricsToken ? `Bearer ${metricsToken}` : "",
        userId,
        isAuth: String(Boolean(token)),
        "X-Client-Type": "web",
      },
    }));
  };

  const requestLink = new ApolloLink(
    (operation, forward) =>
      new Observable((observer) => {
        let handle: Subscription | undefined;
        let cancelled = false;

        Promise.resolve(operation)
          .then((oper) => request(oper))
          .then(() => {
            if (cancelled) return;
            handle = forward(operation).subscribe({
              next: observer.next.bind(observer),
              error: observer.error.bind(observer),
              complete: observer.complete.bind(observer),
            });
          })
          .catch(observer.error.bind(observer));

        return () => {
          cancelled = true;
          handle?.unsubscribe();
        };
      })
  );

  const links: ApolloLink[] = [errorLink];
  if (wsLink) {
    links.push(
      split(({ query }) => {
        const definition = getMainDefinition(query);
        return (
          definition.kind === "OperationDefinition" &&
          definition.operation === "subscription"
        );
      }, wsLink)
    );
  }
  links.push(requestLink);

  return new ApolloClient({
    link: concat(ApolloLink.from(links), httpLink),
    cache,
    devtools: {
      enabled: process.env.NODE_ENV !== "production",
    },
  });
}