import {
  ApolloQueryResult,
  LazyQueryHookOptions,
  OperationVariables,
  QueryResult,
} from "@apollo/client";

export const retryQuery = async <
  T = unknown,
  V extends OperationVariables | LazyQueryHookOptions = OperationVariables,
>(
  queryFn: () => Promise<QueryResult<T, V> | ApolloQueryResult<T>>,
  retries: number,
  delayMs: number
): Promise<QueryResult<T, V> | ApolloQueryResult<T>> => {
  const maxRetries =
    Number.isFinite(retries) && retries > 0 ? Math.floor(retries) : 0;
  const safeDelayMs = Number.isFinite(delayMs) && delayMs > 0 ? delayMs : 0;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await queryFn();
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries && safeDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, safeDelayMs));
      }
    }
  }

  throw lastError;
};