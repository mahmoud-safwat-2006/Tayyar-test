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
} from '@apollo/client';
import { SubscriptionClient } from 'subscriptions-transport-ws';
import { getMainDefinition } from '@apollo/client/utilities';
import { WebSocketLink } from '@apollo/client/link/ws';
import { useEffect, useRef } from 'react';
import { print } from 'graphql';
import { Subscription } from 'zen-observable-ts';

// GraphQL
import { METRICS_GENERAL } from '../api/graphql/mutations/metrics';
import { REFRESH_TOKEN } from '../api/graphql/mutations/authentication/refresh';

// Utility imports
import {
  clearMetricsData,
  getMetricsToken,
  getNonce,
  initializeNonce,
  shouldRefreshToken,
  storeMetricsToken,
} from '../utils/methods/security';
import {
  clearStoredSessionState,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  getUserType,
  setAuthTokens,
  setStoredUser,
} from '../utils/methods/auth';

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;
let accessTokenRefreshPromise: Promise<string | null> | null = null;
let isAuthRedirecting = false;

type GraphQLErrorLike = {
  message?: string;
  extensions?: { code?: string };
};

function normalizeEndpoint(rawUrl: string | undefined, fallback: string): string {
  const value = (rawUrl || fallback).trim();
  return value.endsWith('/') ? value : `${value}/`;
}

async function safeParseJson(response: Response): Promise<Record<string, any> | null> {
  try {
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return null;
    }
    return (await response.json()) as Record<string, any>;
  } catch {
    return null;
  }
}

function getGraphQLErrors(error: unknown): GraphQLErrorLike[] {
  if (typeof error !== 'object' || error === null) return [];

  const graphQLErrors =
    'graphQLErrors' in error && Array.isArray(error.graphQLErrors)
      ? (error.graphQLErrors as GraphQLErrorLike[])
      : [];
  const errors =
    'errors' in error && Array.isArray(error.errors)
      ? (error.errors as GraphQLErrorLike[])
      : [];
  const resultErrors =
    'result' in error &&
    typeof error.result === 'object' &&
    error.result !== null &&
    'errors' in error.result &&
    Array.isArray(error.result.errors)
      ? (error.result.errors as GraphQLErrorLike[])
      : [];

  return [...graphQLErrors, ...errors, ...resultErrors];
}

function isMetricsAuthError(error: unknown): boolean {
  return getGraphQLErrors(error).some((graphQLError) => {
    const message = graphQLError.message?.toLowerCase() ?? '';
    return (
      message.includes('fingerprint mismatch') ||
      message.includes('nonce header missing') ||
      message.includes('token missing') ||
      message.includes('unauthorized: invalid token') ||
      message.includes('unauthorized: jwt expired')
    );
  });
}

function hasAuthError(error: unknown, codes: string[]): boolean {
  const normalizedCodes = new Set(codes);
  return getGraphQLErrors(error).some((graphQLError) =>
    normalizedCodes.has(graphQLError.extensions?.code ?? '')
  );
}

function hasMessage(error: unknown, value: string): boolean {
  return getGraphQLErrors(error).some((graphQLError) =>
    (graphQLError.message ?? '').toLowerCase().includes(value)
  );
}

function hasExpiredAccessToken(error: unknown): boolean {
  return (
    hasAuthError(error, ['TOKEN_EXPIRED']) ||
    hasMessage(error, 'access token expired')
  );
}

function hasInvalidAccessToken(error: unknown): boolean {
  return (
    hasAuthError(error, ['INVALID_TOKEN']) ||
    getGraphQLErrors(error).some(
      (graphQLError) =>
        (graphQLError.message ?? '').trim().toLowerCase() === 'invalid token'
    )
  );
}

function isOperationAlreadyRetried(operation: Operation, key: string): boolean {
  return Boolean(operation.getContext()[key]);
}

function markOperationRetried(operation: Operation, key: string): void {
  operation.setContext((prev: Record<string, unknown>) => ({ ...prev, [key]: true }));
}

function isGraphQLResponseError(result: unknown): result is {
  errors: GraphQLErrorLike[];
} {
  return (
    typeof result === 'object' &&
    result !== null &&
    'errors' in result &&
    Array.isArray(result.errors) &&
    result.errors.length > 0
  );
}

function handleInvalidSession(): void {
  if (typeof window === 'undefined' || isAuthRedirecting) return;
  if (window.location.pathname.startsWith('/authentication')) return;

  isAuthRedirecting = true;
  clearStoredSessionState();
  clearMetricsData();
  window.location.assign('/authentication/login');
}

async function fetchMetricsToken(serverUrl?: string): Promise<string | null> {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      if (!serverUrl) return null;

      const nonce = getNonce();
      const response = await fetch(`${serverUrl}graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          nonce: nonce || '',
          'x-platform': 'web',
          'X-Client-Type': 'web',
        },
        body: JSON.stringify({
          query: print(METRICS_GENERAL),
        }),
      });

      const result = await safeParseJson(response);
      if (!response.ok || !result || isGraphQLResponseError(result)) {
        return null;
      }

      if (result.data?.metricsGeneral) {
        const { experience, hehe } = result.data.metricsGeneral;

        if (nonce !== getNonce()) {
          return null;
        }

        storeMetricsToken(experience, hehe);
        return experience as string;
      }

      return null;
    } catch {
      return null;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function refreshAccessToken(serverUrl?: string): Promise<string | null> {
  if (accessTokenRefreshPromise) {
    return accessTokenRefreshPromise;
  }

  accessTokenRefreshPromise = (async () => {
    try {
      if (!serverUrl) return null;

      const refreshToken = getRefreshToken();
      const userType = getUserType();
      if (!refreshToken || !userType) return null;

      if (shouldRefreshToken()) {
        await fetchMetricsToken(serverUrl);
      }

      const executeRefresh = async () => {
        const response = await fetch(`${serverUrl}graphql`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            nonce: getNonce() || '',
            'bop-auth': getMetricsToken()
              ? `Bearer ${getMetricsToken()}`
              : '',
            'x-platform': 'web',
            'X-Client-Type': 'web',
          },
          body: JSON.stringify({
            query: print(REFRESH_TOKEN),
            variables: { refreshToken, userType },
          }),
        });

        return {
          response,
          result: await safeParseJson(response),
        };
      };

      let { response, result } = await executeRefresh();
      if (isMetricsAuthError(result)) {
        clearMetricsData();
        initializeNonce();
        const metricsToken = await fetchMetricsToken(serverUrl);
        if (!metricsToken) return null;
        ({ response, result } = await executeRefresh());
      }

      const refreshedSession = result?.data?.refreshToken;

      if (
        !response.ok ||
        !result ||
        isGraphQLResponseError(result) ||
        !refreshedSession?.token
      ) {
        return null;
      }

      setAuthTokens(refreshedSession);
      const storedUser = getStoredUser();
      if (storedUser) {
        setStoredUser({
          ...storedUser,
          ...refreshedSession,
        });
      }

      return refreshedSession.token as string;
    } catch {
      return null;
    } finally {
      accessTokenRefreshPromise = null;
    }
  })();

  return accessTokenRefreshPromise;
}

export const useSetupApollo = (): ApolloClient<NormalizedCacheObject> => {
  const clientRef = useRef<ApolloClient<NormalizedCacheObject> | null>(null);

  const SERVER_URL = normalizeEndpoint(
    process.env.NEXT_PUBLIC_SERVER_URL,
    'http://localhost:8001/'
  );
  const WS_SERVER_URL = normalizeEndpoint(
    process.env.NEXT_PUBLIC_WS_SERVER_URL,
    'ws://localhost:8001/'
  );

  useEffect(() => {
    if (shouldRefreshToken()) {
      void fetchMetricsToken(SERVER_URL);
    }
  }, [SERVER_URL]);

  if (clientRef.current) {
    return clientRef.current;
  }

  initializeNonce();

  const cache = new InMemoryCache();

  const httpLink = createHttpLink({
    uri: `${SERVER_URL}graphql`,
  });

  const wsLink =
    typeof window !== 'undefined'
      ? new WebSocketLink(
          new SubscriptionClient(`${WS_SERVER_URL}graphql`, {
            reconnect: true,
            timeout: 30000,
            lazy: true,
            connectionParams: () => ({
              authorization: getAccessToken() ? `Bearer ${getAccessToken()}` : '',
            }),
          })
        )
      : httpLink;

  const errorLink = new ApolloLink(
    (operation, forward) =>
      new Observable((observer) => {
        let handle: Subscription | undefined;
        let isUnsubscribed = false;

        const handleAuthFailure = async (payload: unknown): Promise<boolean> => {
          if (
            hasExpiredAccessToken(payload) &&
            !isOperationAlreadyRetried(operation, 'accessTokenRetry')
          ) {
            markOperationRetried(operation, 'accessTokenRetry');
            const refreshedToken = await refreshAccessToken(SERVER_URL);

            if (refreshedToken && !isUnsubscribed) {
              run();
              return true;
            }
          }

          if (
            hasExpiredAccessToken(payload) ||
            hasInvalidAccessToken(payload)
          ) {
            handleInvalidSession();
          }

          return false;
        };

        const run = () => {
          handle?.unsubscribe();
          handle = forward(operation).subscribe({
            next: async (result) => {
              if (await handleAuthFailure(result)) {
                return;
              }
              if (!isUnsubscribed) {
                observer.next(result);
              }
            },
            complete: () => {
              if (!isUnsubscribed) {
                observer.complete();
              }
            },
            error: async (error) => {
              if (await handleAuthFailure(error)) {
                return;
              }
              if (!isUnsubscribed) {
                observer.error(error);
              }
            },
          });
        };

        run();

        return () => {
          isUnsubscribed = true;
          handle?.unsubscribe();
        };
      })
  );

  const request = async (operation: Operation): Promise<void> => {
    const token = getAccessToken();
    const userId =
      typeof window === 'undefined' ? '' : localStorage.getItem('userId');
    const operationName = operation.operationName;

    if (operationName !== 'MetricsGeneral' && shouldRefreshToken()) {
      await fetchMetricsToken(SERVER_URL);
    }

    const nonce = getNonce();
    const metricsToken = getMetricsToken();

    operation.setContext((prev: Record<string, unknown>) => ({
      ...prev,
      headers: {
        ...((prev.headers as Record<string, unknown> | undefined) || {}),
        authorization: token ? `Bearer ${token}` : '',
        nonce: nonce || '',
        'bop-auth': metricsToken ? `Bearer ${metricsToken}` : '',
        userId: userId ?? '',
        isAuth: !!token,
        'X-Client-Type': 'web',
        'x-platform': 'web',
      },
    }));
  };

  const requestLink = new ApolloLink(
    (operation, forward) =>
      new Observable((observer) => {
        let handle: Subscription | undefined;
        let isUnsubscribed = false;

        const retryWithFreshMetricsToken = async (): Promise<boolean> => {
          if (
            operation.operationName === 'MetricsGeneral' ||
            isOperationAlreadyRetried(operation, 'metricsTokenRetry')
          ) {
            return false;
          }

          markOperationRetried(operation, 'metricsTokenRetry');
          clearMetricsData();
          initializeNonce();
          const metricsToken = await fetchMetricsToken(SERVER_URL);
          if (!metricsToken || isUnsubscribed) return false;

          await request(operation);
          handle = forward(operation).subscribe({
            next: observer.next.bind(observer),
            error: observer.error.bind(observer),
            complete: observer.complete.bind(observer),
          });
          return true;
        };

        Promise.resolve(operation)
          .then((oper) => request(oper))
          .then(() => {
            if (isUnsubscribed) return;

            handle = forward(operation).subscribe({
              next: async (result) => {
                if (
                  isMetricsAuthError(result) &&
                  (await retryWithFreshMetricsToken())
                ) {
                  return;
                }

                if (!isUnsubscribed) {
                  observer.next(result);
                }
              },
              error: async (error) => {
                if (
                  isMetricsAuthError(error) &&
                  (await retryWithFreshMetricsToken())
                ) {
                  return;
                }

                if (!isUnsubscribed) {
                  observer.error(error);
                }
              },
              complete: () => {
                if (!isUnsubscribed) {
                  observer.complete();
                }
              },
            });
          })
          .catch((error) => {
            if (!isUnsubscribed) {
              observer.error(error);
            }
          });

        return () => {
          isUnsubscribed = true;
          handle?.unsubscribe();
        };
      })
  );

  const terminatingLink = split(({ query }) => {
    const definition = getMainDefinition(query);
    return (
      definition.kind === 'OperationDefinition' &&
      definition.operation === 'subscription'
    );
  }, wsLink);

  const client = new ApolloClient({
    link: concat(
      ApolloLink.from([errorLink, terminatingLink, requestLink]),
      httpLink
    ),
    cache,
    connectToDevTools: process.env.NODE_ENV !== 'production',
  });

  clientRef.current = client;
  return client;
};