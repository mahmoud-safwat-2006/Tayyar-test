import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

export type AuthRole = "customer" | "rider" | "store" | "vendor" | "admin" | "staff";

export interface AccessTokenPayload {
  sub: string;
  role: AuthRole;
  userType: string;
  email?: string;
  restaurantId?: string;
  permissions?: string[];
  tokenVersion?: number;
}

export interface RefreshTokenPayload {
  sub: string;
  role: AuthRole;
  userType: string;
  tokenVersion?: number;
}

export interface PublicAccessTokenPayload {
  nonceHash: string;
  uaHash: string;
  scope: "public";
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

export function signAccessToken(payload: AccessTokenPayload): {
  token: string;
  tokenExpiration: number;
} {
  const token = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
  const decoded = jwt.decode(token) as jwt.JwtPayload | null;
  return {
    token,
    tokenExpiration: decoded?.exp ? decoded.exp * 1000 : Date.now() + 7 * 86400_000,
  };
}

export function signRefreshToken(payload: RefreshTokenPayload): {
  refreshToken: string;
  refreshTokenExpiration: number;
} {
  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
  const decoded = jwt.decode(refreshToken) as jwt.JwtPayload | null;
  return {
    refreshToken,
    refreshTokenExpiration: decoded?.exp ? decoded.exp * 1000 : Date.now() + 30 * 86400_000,
  };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
}

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function signPublicAccessToken(
  nonce: string,
  userAgent = "",
): {
  token: string;
  expiresAtIso: string;
} {
  const ttl = env.PUBLIC_TOKEN_TTL_SECONDS;
  const payload: PublicAccessTokenPayload = {
    nonceHash: sha256(nonce),
    uaHash: sha256(userAgent),
    scope: "public",
  };
  const token = jwt.sign(payload, env.PUBLIC_TOKEN_SECRET, { expiresIn: ttl });
  const expiresAtIso = new Date(Date.now() + ttl * 1000).toISOString();
  return { token, expiresAtIso };
}

export function verifyPublicAccessToken(
  token: string,
  nonce: string,
  _userAgent = "",
): PublicAccessTokenPayload {
  const decoded = jwt.verify(token, env.PUBLIC_TOKEN_SECRET) as PublicAccessTokenPayload;
  if (decoded.scope !== "public" || decoded.nonceHash !== sha256(nonce)) {
    throw new Error("Fingerprint mismatch");
  }
  return decoded;
}

export function generateOtpCode(length = 6): string {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return String(crypto.randomInt(min, max + 1));
}
