import type { Request } from "express";
import { GraphQLError } from "graphql";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import {
  verifyAccessToken,
  verifyPublicAccessToken,
  type AccessTokenPayload,
  type AuthRole,
} from "./jwt";

export interface GraphQLContext {
  user: AccessTokenPayload | null;
  tokenErrorCode: "TOKEN_EXPIRED" | "INVALID_TOKEN" | null;
  publicAccessValid: boolean;
  publicAccessError: string | null;
  locale: "en" | "ar";
  platform: string;
  clientType: string;
  ip: string;
}

function extractBearer(rawHeader?: string): string {
  if (!rawHeader) return "";
  return rawHeader.startsWith("Bearer ") ? rawHeader.slice(7).trim() : rawHeader.trim();
}

function resolveLocale(rawLang?: string): "en" | "ar" {
  return rawLang?.toLowerCase().startsWith("ar") ? "ar" : "en";
}

function buildContextFromHeaders(
  headers: Record<string, string | string[] | undefined>,
  ip = "unknown",
): GraphQLContext {
  const authHeader =
    typeof headers.authorization === "string"
      ? headers.authorization
      : typeof headers.Authorization === "string"
        ? headers.Authorization
        : "";
  const bopHeader = typeof headers["bop-auth"] === "string" ? headers["bop-auth"] : "";
  const nonce = typeof headers.nonce === "string" ? headers.nonce : "";
  const userAgent = typeof headers["user-agent"] === "string" ? headers["user-agent"] : "";
  const acceptLanguage =
    typeof headers["accept-language"] === "string" ? headers["accept-language"] : "en";
  const platform = typeof headers["x-platform"] === "string" ? headers["x-platform"] : "unknown";
  const clientType =
    typeof headers["x-client-type"] === "string" ? headers["x-client-type"] : platform;

  let user: AccessTokenPayload | null = null;
  let tokenErrorCode: "TOKEN_EXPIRED" | "INVALID_TOKEN" | null = null;

  const bearerToken = extractBearer(authHeader);
  if (bearerToken) {
    try {
      user = verifyAccessToken(bearerToken);
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        tokenErrorCode = "TOKEN_EXPIRED";
      } else {
        tokenErrorCode = "INVALID_TOKEN";
      }
    }
  }

  let publicAccessValid = !env.REQUIRE_PUBLIC_ACCESS_TOKEN;
  let publicAccessError: string | null = null;

  const bopToken = extractBearer(bopHeader);
  if (bopToken && nonce) {
    try {
      verifyPublicAccessToken(bopToken, nonce, userAgent);
      publicAccessValid = true;
    } catch (err) {
      publicAccessValid = !env.REQUIRE_PUBLIC_ACCESS_TOKEN;
      publicAccessError =
        err instanceof jwt.TokenExpiredError
          ? "Unauthorized: jwt expired"
          : "Unauthorized: invalid token";
    }
  } else if (env.REQUIRE_PUBLIC_ACCESS_TOKEN) {
    publicAccessError = !nonce ? "Nonce header missing" : "Token missing";
  }

  return {
    user,
    tokenErrorCode,
    publicAccessValid,
    publicAccessError,
    locale: resolveLocale(acceptLanguage),
    platform,
    clientType,
    ip,
  };
}

export function buildHttpContext(req: Request): GraphQLContext {
  return buildContextFromHeaders(
    req.headers as Record<string, string | string[] | undefined>,
    req.ip || "unknown",
  );
}

export function buildWsContext(connectionParams: Record<string, unknown> = {}): GraphQLContext {
  const normalized: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(connectionParams)) {
    if (typeof value === "string") {
      normalized[key.toLowerCase()] = value;
    }
  }
  return buildContextFromHeaders(normalized, "websocket");
}

export function requireAuth(ctx: GraphQLContext, allowedRoles?: AuthRole[]): AccessTokenPayload {
  if (ctx.tokenErrorCode === "TOKEN_EXPIRED") {
    throw new GraphQLError("Access token expired", {
      extensions: { code: "TOKEN_EXPIRED" },
    });
  }
  if (ctx.tokenErrorCode === "INVALID_TOKEN") {
    throw new GraphQLError("Invalid token", {
      extensions: { code: "INVALID_TOKEN" },
    });
  }
  if (!ctx.user) {
    throw new GraphQLError("Unauthenticated", {
      extensions: { code: "UNAUTHENTICATED" },
    });
  }
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(ctx.user.role)) {
    throw new GraphQLError("Forbidden", {
      extensions: { code: "FORBIDDEN" },
    });
  }
  return ctx.user;
}

export function requirePublicAccess(ctx: GraphQLContext): void {
  if (env.REQUIRE_PUBLIC_ACCESS_TOKEN && !ctx.publicAccessValid) {
    throw new GraphQLError(ctx.publicAccessError || "Unauthorized: invalid token", {
      extensions: { code: "UNAUTHENTICATED" },
    });
  }
}
