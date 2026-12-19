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
import { getMainDefinition } from "@apollo/client/utilities";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { DefinitionNode, FragmentDefinitionNode } from "graphql";
import { Platform } from "react-native";
import { Subscription } from "zen-observable-ts";

import { StoreEnvironment } from "@/environment";
import { removeItem } from "../services";
import PublicAccessTokenService, {
  STORE_PUBLIC_ACCESS_USER_AGENT,
} from "../services/public-access-token.service";

let isAuthRedirecting = false;

const getRequestLocale = async (): Promise<"en" | "ar"> => {
  try {
    const stored =
      (await AsyncStorage.getItem("lang")) ??
      (await AsyncStorage.getItem("tayyar-language"));
    return stored?.toLowerCase().startsWith("ar") ? "ar" : "en";
  } catch {
    return "en";
  }
};

const decodeBase64Url = (value: string): string => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = base64.length % 4;
  return globalThis.atob(padding ? base64 + "=".repeat(4 - padding) : base64);
};

const isExpiredJwt = (token: string | null): boolean => {
  if (!token) return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return true;
    const payload = JSON.parse(decodeBase64Url(parts[1])) as { exp?: unknown };
    return (
      typeof payload.exp === "number" &&
      payload.exp * 1000 <= Date.now() + 15000
    );
  } catch {
    return true;
  }
};

interface ApolloSetupOptions {
  environment: StoreEnvironment;
  tokenKey: string;
  storeIdKey: string;
}

async function handleInvalidSession(
  tokenKey: string,
  storeIdKey: string,
): Promise<void> {
  if (isAuthRedirecting) return;
  isAuthRedirecting = true;

  try {
    await Promise.all([
      SecureStore.deleteItemAsync(tokenKey),
      SecureStore.deleteItemAsync(storeIdKey).catch(() => undefined),
      removeItem(storeIdKey).catch(() => undefined),
    ]);
    router.replace("/(un-protected)/login");
  } finally {
    setTimeout(() => {
      isAuthRedirecting = false;
    }, 1000);
  }
}

const setupApollo = ({
  environment,
  tokenKey,
  storeIdKey,
}: ApolloSetupOptions) => {
  const { GRAPHQL_URL, WS_GRAPHQL_URL, PUBLIC_ACCESS_REQUIRED } = environment;

  const cache = new InMemoryCache();
  const httpLink = createHttpLink({
    uri: GRAPHQL_URL,
  });

  // Authenticate the subscription WebSocket the same way HTTP requests are
  // authenticated so `subscribePlaceOrder` receives valid credentials.
  const wsLink = new WebSocketLink({
    uri: WS_GRAPHQL_URL,
    options: {
      reconnect: true,
      lazy: true,
      timeout: 30000,
      connectionParams: async () => {
        const token = await SecureStore.getItemAsync(tokenKey);
        const locale = await getRequestLocale();
        if (isExpiredJwt(token)) {
          await handleInvalidSession(tokenKey, storeIdKey);
          return {
            authorization: "",
            "x-platform": Platform.OS,
            "accept-language": locale,
            "user-agent": STORE_PUBLIC_ACCESS_USER_AGENT,
          };
        }
        const params: Record<string, string> = {
          authorization: token ? `Bearer ${token}` : "",
          "x-platform": Platform.OS,
          "accept-language": locale,
          "user-agent": STORE_PUBLIC_ACCESS_USER_AGENT,
        };

        if (PUBLIC_ACCESS_REQUIRED) {
          const nonce = PublicAccessTokenService.getNonce();
          let publicToken: string | null = null;
          try {
            publicToken = await PublicAccessTokenService.getToken(client);
          } catch {
            publicToken = null;
          }
          params.nonce = nonce || "";
          params["bop-auth"] = publicToken ? `Bearer ${publicToken}` : "";
        }

        return params;
      },
    },
  });

  const request = async (operation: Operation) => {
    const skipPublicAuth =
      operation.getContext().headers?.["x-skip-public-auth"];
    const token = await SecureStore.getItemAsync(tokenKey);
    const locale = await getRequestLocale();
    if (isExpiredJwt(token)) {
      await handleInvalidSession(tokenKey, storeIdKey);
      throw new Error("Session expired");
    }

    const headers: Record<string, string> = {
      authorization: token ? `Bearer ${token}` : "",
      "x-platform": Platform.OS,
      "accept-language": locale,
      "user-agent": STORE_PUBLIC_ACCESS_USER_AGENT,
      ...operation.getContext().headers,
    };

    if (PUBLIC_ACCESS_REQUIRED && !skipPublicAuth) {
      const nonce = PublicAccessTokenService.getNonce();
      const publicToken = await PublicAccessTokenService.getToken(client);
      headers.nonce = nonce || "";
      headers["bop-auth"] = publicToken ? `Bearer ${publicToken}` : "";
    }

    operation.setContext({ headers });
  };

  const requestLink = new ApolloLink(
    (operation, forward) =>
      new Observable((observer) => {
        let handle: Subscription | undefined;
        Promise.resolve(operation)
          .then((oper) => request(oper))
          .then(() => {
            handle = forward(operation).subscribe({
              next: observer.next.bind(observer),
              error: observer.error.bind(observer),
              complete: observer.complete.bind(observer),
            });
          })
          .catch(observer.error.bind(observer));

        return () => {
          handle?.unsubscribe();
        };
      }),
  );

  const errorLink = onError(
    ({ graphQLErrors, networkError, operation, forward }) => {
      const invalidCodes = [
        "TOKEN_EXPIRED",
        "INVALID_TOKEN",
        "UNAUTHENTICATED",
      ];
      const hasInvalidSession = (graphQLErrors || []).some(
        (graphQLError) =>
          typeof graphQLError?.extensions?.code === "string" &&
          invalidCodes.includes(graphQLError.extensions.code),
      );
      const isUnauthorizedNetworkError =
        networkError &&
        "statusCode" in networkError &&
        networkError.statusCode === 401;

      const hadUserAuthorization = Boolean(
        operation.getContext().headers?.authorization,
      );
      const skippedPublicAuth = Boolean(
        operation.getContext().headers?.["x-skip-public-auth"],
      );
      const hasPublicProofFailure =
        PUBLIC_ACCESS_REQUIRED &&
        !hadUserAuthorization &&
        !skippedPublicAuth &&
        (hasInvalidSession ||
          (graphQLErrors || []).some((error) => {
            const message = error.message.toLowerCase();
            return (
              message.includes("public proof") ||
              message.includes("fingerprint") ||
              message.includes("invalid token") ||
              message.includes("unauthorized")
            );
          }));

      if (
        hasPublicProofFailure &&
        !operation.getContext().hasRetriedPublicProof
      ) {
        operation.setContext({ hasRetriedPublicProof: true });

        return new Observable((observer) => {
          let retrySubscription: Subscription | undefined;

          void PublicAccessTokenService.reset(client)
            .then(() => {
              retrySubscription = forward(operation).subscribe({
                next: observer.next.bind(observer),
                error: observer.error.bind(observer),
                complete: observer.complete.bind(observer),
              });
            })
            .catch(observer.error.bind(observer));

          return () => retrySubscription?.unsubscribe();
        });
      }

      if (
        hadUserAuthorization &&
        (hasInvalidSession || isUnauthorizedNetworkError)
      ) {
        void handleInvalidSession(tokenKey, storeIdKey);
      }
    },
  );

  const terminatingLink = split(
    ({ query }) => {
      const definition = getMainDefinition(query) as
        | DefinitionNode
        | (FragmentDefinitionNode & {
            kind: string;
            operation?: string;
          });
      return (
        definition.kind === "OperationDefinition" &&
        definition.operation === "subscription"
      );
    },
    wsLink,
    httpLink,
  );

  const link = ApolloLink.from([errorLink, requestLink, terminatingLink]);
  const client: ApolloClient<NormalizedCacheObject> = new ApolloClient({
    link,
    cache,
  });

  Object.assign(client, {
    disposeModeClient: () => {
      const subscriptionClient = (
        wsLink as unknown as {
          subscriptionClient?: {
            close: (isForced?: boolean, closedByUser?: boolean) => void;
          };
        }
      ).subscriptionClient;
      subscriptionClient?.close(true, true);
      client.stop();
    },
  });

  return client;
};

export const disposeApollo = (
  client: ApolloClient<NormalizedCacheObject> & {
    disposeModeClient?: () => void;
  },
) => {
  client.disposeModeClient?.();
  void client.clearStore();
};

export default setupApollo;
