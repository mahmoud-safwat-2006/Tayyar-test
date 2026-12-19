import {
  DocumentNode,
  LazyQueryHookOptions,
  OperationVariables,
  useLazyQuery,
} from "@apollo/client";
import { WatchQueryFetchPolicy } from "@apollo/client/core/watchQueryOptions";
import { debounce } from "lodash";
import { useCallback, useEffect, useMemo } from "react";

import { retryQuery } from "@/lib/utils/methods/global";

export const useLazyQueryQL = <
  T = unknown,
  V extends OperationVariables | LazyQueryHookOptions = OperationVariables,
>(
  query: DocumentNode,
  options: {
    enabled?: boolean;
    debounceMs?: number;
    pollInterval?: number;
    fetchPolicy?: WatchQueryFetchPolicy;
    retry?: number;
    retryDelayMs?: number;
    onCompleted?: (data: NoInfer<T>) => void;
  } = {},
  variables?: V
) => {
  const {
    enabled = true,
    debounceMs = 500,
    pollInterval,
    fetchPolicy,
    retry = 3,
    retryDelayMs = 1000,
    onCompleted,
  } = options;

  const [fetch, { data, error, loading }] = useLazyQuery<T, V>(query, {
    variables,
    fetchPolicy,
    pollInterval,
    onCompleted,
  });

  const debouncedFetch = useMemo(
    () =>
      debounce(async (callVariables?: V) => {
        try {
          return await retryQuery(
            () =>
              fetch(
                callVariables !== undefined
                  ? { variables: callVariables }
                  : undefined
              ),
            retry,
            retryDelayMs
          );
        } catch {
          return undefined;
        }
      }, debounceMs),
    [fetch, debounceMs, retry, retryDelayMs]
  );

  useEffect(() => {
    return () => {
      debouncedFetch.cancel();
    };
  }, [debouncedFetch]);

  const handleFetch = useCallback(
    async (callVariables?: V) => {
      if (enabled) {
        await debouncedFetch(callVariables);
      }
    },
    [enabled, debouncedFetch]
  );

  return {
    data,
    error,
    loading,
    fetch: handleFetch,
    isError: Boolean(error),
    isSuccess: Boolean(data),
  };
};