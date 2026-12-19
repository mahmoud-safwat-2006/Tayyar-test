export interface SessionInvalidationEvent {
  riderIdKey: string;
  tokenKey: string;
}

interface GraphQLErrorLike {
  extensions?: { code?: unknown };
  message?: unknown;
}

type SessionInvalidationListener = (event: SessionInvalidationEvent) => boolean;

const listeners = new Set<SessionInvalidationListener>();

export const hasCompleteRiderSession = (
  token: string | null | undefined,
  riderId: string | null | undefined,
): boolean => Boolean(token?.trim() && riderId?.trim());

export const subscribeToSessionInvalidation = (
  listener: SessionInvalidationListener,
): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const publishSessionInvalidation = (
  event: SessionInvalidationEvent,
): number => {
  let handledCount = 0;
  for (const listener of [...listeners]) {
    try {
      if (listener(event)) {
        handledCount += 1;
      }
    } catch (error) {
      console.warn("Session invalidation listener failed:", error);
    }
  }
  return handledCount;
};

export const isInvalidRiderSessionError = (
  error: GraphQLErrorLike | null | undefined,
  operationName = "",
): boolean => {
  if (!error) return false;

  const code =
    typeof error.extensions?.code === "string"
      ? error.extensions.code.trim().toUpperCase()
      : "";
  const message =
    typeof error.message === "string" ? error.message.trim().toLowerCase() : "";

  // The public proof gateway uses "Unauthorized: ..." errors too. Those must
  // refresh public access rather than destroy a valid rider login.
  if (
    message.startsWith("unauthorized:") ||
    message.includes("fingerprint") ||
    message.includes("public token") ||
    message.includes("bop-auth") ||
    message.includes("nonce")
  ) {
    return false;
  }

  if (["UNAUTHENTICATED", "TOKEN_EXPIRED", "INVALID_TOKEN"].includes(code)) {
    return true;
  }

  if (
    message === "unauthorized" ||
    message.startsWith("unauthenticated") ||
    message.includes("access token expired") ||
    message === "invalid token" ||
    message.includes("token must be provided")
  ) {
    return true;
  }

  // A rider profile is the session identity. A forbidden/missing result here
  // means the stored rider id no longer belongs to the authenticated token.
  return (
    operationName.toLowerCase() === "rider" &&
    (code === "FORBIDDEN" ||
      message.includes("not authorized") ||
      message.includes("rider does not exist") ||
      message.includes("rider not found"))
  );
};