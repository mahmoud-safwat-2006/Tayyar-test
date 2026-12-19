import "react-native-get-random-values";

import { ApolloClient, gql, NormalizedCacheObject } from "@apollo/client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const METRICS_GENERAL = gql`
  mutation MetricsGeneral {
    metricsGeneral {
      excellence
      topgun
      experience
      skydiver
      rider
      haha
      hehe
      huhu
      yoyo
      turu
    }
  }
`;

// Obfuscated storage keys
const KEYS = {
  TOKEN: "usr_prf_cache",
  NONCE: "dev_meta_id",
  EXPIRY: "sess_ttl_ts",
};

export const STORE_PUBLIC_ACCESS_USER_AGENT = `Tayyar-Store-App/${Platform.OS}`;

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

const parseExpiryTimestamp = (
  raw: string | number | null | undefined,
): number | null => {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }

  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }

  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const numeric = Number(trimmed);
    return Number.isFinite(numeric) ? numeric : null;
  }

  const parsed = new Date(trimmed).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

class PublicAccessTokenService {
  private static instance: PublicAccessTokenService;
  private nonce: string | null = null;
  private token: string | null = null;
  private expiry: number | null = null;
  private initPromise: Promise<void> | null = null;
  private initScope: string | null = null;
  private refreshPromise: Promise<void> | null = null;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private scope = "legacy";
  private scopeGeneration = 0;

  private constructor() {}

  private static readonly REFRESH_BUFFER_MS = 30_000;
  private static readonly EXPIRY_SKEW_MS = 5_000;
  private static readonly MAX_TIMER_DELAY_MS = 2_147_483_647;

  static getInstance(): PublicAccessTokenService {
    if (!PublicAccessTokenService.instance) {
      PublicAccessTokenService.instance = new PublicAccessTokenService();
    }
    return PublicAccessTokenService.instance;
  }

  async initialize(
    apolloClient: ApolloClient<NormalizedCacheObject>,
    scope: string,
  ): Promise<void> {
    if (this.scope !== scope) {
      this.pause();
      this.scopeGeneration += 1;
      this.initPromise = null;
      this.initScope = null;
      this.refreshPromise = null;
      this.nonce = null;
      this.token = null;
      this.expiry = null;
      this.scope = scope;
    } else if (this.initPromise && this.initScope === scope) {
      return this.initPromise;
    }

    const generation = this.scopeGeneration;
    let currentInitPromise: Promise<void> | null = null;
    currentInitPromise = (async () => {
      try {
        const stored = await this.loadFromStorage(scope);
        if (generation !== this.scopeGeneration || scope !== this.scope) return;

        this.nonce = stored.nonce;
        this.token = stored.token;
        this.expiry = stored.expiry;

        if (!this.nonce) {
          this.nonce = await this.generateNonce();
          await SecureStore.setItemAsync(this.key(KEYS.NONCE), this.nonce);
        }

        if (generation !== this.scopeGeneration || scope !== this.scope) return;

        if (!this.token || this.isExpired()) {
          await this.refreshToken(apolloClient);
        } else {
          this.scheduleRefresh(apolloClient);
        }
      } finally {
        if (currentInitPromise && this.initPromise === currentInitPromise) {
          this.initPromise = null;
          this.initScope = null;
        }
      }
    })();

    this.initScope = scope;
    this.initPromise = currentInitPromise;
    return currentInitPromise;
  }

  private key(base: string): string {
    return this.scopedKey(base, this.scope);
  }

  private scopedKey(base: string, scope: string): string {
    const safeScope = scope.replace(/[^A-Za-z0-9._-]/g, "_");
    return `${base}.${safeScope}`;
  }

  private scheduleRefresh(
    apolloClient: ApolloClient<NormalizedCacheObject>,
  ): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }

    if (!this.expiry || !Number.isFinite(this.expiry)) return;

    const timeUntilExpiry = this.expiry - Date.now();
    const refreshTime = Math.min(
      Math.max(
        timeUntilExpiry - PublicAccessTokenService.REFRESH_BUFFER_MS,
        1000,
      ),
      PublicAccessTokenService.MAX_TIMER_DELAY_MS,
    );
    const generation = this.scopeGeneration;
    const scope = this.scope;

    this.refreshTimer = setTimeout(() => {
      void (async () => {
        if (generation !== this.scopeGeneration || scope !== this.scope) return;
        try {
          await this.refreshToken(apolloClient);
        } catch {
          // Next API call will retry token refresh
        }
      })();
    }, refreshTime);
  }

  private async generateNonce(): Promise<string> {
    const deviceId = Device.osBuildId || Device.osInternalBuildId || "unknown";
    const bytes = new Uint8Array(16);

    if (typeof globalThis.crypto?.getRandomValues === "function") {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }

    const random = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const timestamp = Date.now().toString(36);
    return `${deviceId}-${timestamp}-${random}`;
  }

  private async loadFromStorage(scope: string): Promise<{
    nonce: string | null;
    token: string | null;
    expiry: number | null;
  }> {
    try {
      const [nonce, token, expiryStr] = await Promise.all([
        SecureStore.getItemAsync(this.scopedKey(KEYS.NONCE, scope)),
        SecureStore.getItemAsync(this.scopedKey(KEYS.TOKEN, scope)),
        SecureStore.getItemAsync(this.scopedKey(KEYS.EXPIRY, scope)),
      ]);
      return {
        nonce,
        token,
        expiry: parseExpiryTimestamp(expiryStr),
      };
    } catch {
      return { nonce: null, token: null, expiry: null };
    }
  }

  private isExpired(): boolean {
    if (!this.expiry || !Number.isFinite(this.expiry)) return true;
    return Date.now() >= this.expiry - PublicAccessTokenService.EXPIRY_SKEW_MS;
  }

  async refreshToken(
    apolloClient: ApolloClient<NormalizedCacheObject>,
  ): Promise<void> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const generation = this.scopeGeneration;
    const scope = this.scope;
    let currentRefreshPromise: Promise<void> | null = null;
    currentRefreshPromise = (async () => {
      const nonce = this.nonce ?? (await this.generateNonce());
      if (generation !== this.scopeGeneration || scope !== this.scope) return;
      this.nonce = nonce;

      try {
        const locale = await getRequestLocale();
        const { data } = await apolloClient.mutate({
          mutation: METRICS_GENERAL,
          context: {
            headers: {
              nonce,
              "x-platform": Platform.OS,
              "accept-language": locale,
              "user-agent": STORE_PUBLIC_ACCESS_USER_AGENT,
              "x-skip-public-auth": "true",
            },
          },
          fetchPolicy: "no-cache",
        });

        const token = data?.metricsGeneral?.experience;
        const parsedExpiry = parseExpiryTimestamp(data?.metricsGeneral?.hehe);

        if (typeof token !== "string" || !token || parsedExpiry === null) {
          throw new Error("Invalid data returned from metricsGeneral");
        }

        if (generation !== this.scopeGeneration || scope !== this.scope) return;

        this.token = token;
        this.expiry = parsedExpiry;

        await Promise.all([
          SecureStore.setItemAsync(this.scopedKey(KEYS.NONCE, scope), nonce),
          SecureStore.setItemAsync(this.scopedKey(KEYS.TOKEN, scope), token),
          SecureStore.setItemAsync(
            this.scopedKey(KEYS.EXPIRY, scope),
            parsedExpiry.toString(),
          ),
        ]);

        if (generation === this.scopeGeneration && scope === this.scope) {
          this.scheduleRefresh(apolloClient);
        }
      } finally {
        if (
          currentRefreshPromise &&
          this.refreshPromise === currentRefreshPromise
        ) {
          this.refreshPromise = null;
        }
      }
    })();

    this.refreshPromise = currentRefreshPromise;
    return currentRefreshPromise;
  }

  async getToken(
    apolloClient: ApolloClient<NormalizedCacheObject>,
  ): Promise<string | null> {
    if (!this.token || this.isExpired()) {
      await this.refreshToken(apolloClient);
    }
    return this.token;
  }

  getNonce(): string | null {
    return this.nonce;
  }

  pause(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  async clearTokens(): Promise<void> {
    this.pause();
    this.scopeGeneration += 1;
    this.initPromise = null;
    this.initScope = null;
    this.refreshPromise = null;
    this.nonce = null;
    this.token = null;
    this.expiry = null;
    await Promise.all([
      SecureStore.deleteItemAsync(this.key(KEYS.NONCE)),
      SecureStore.deleteItemAsync(this.key(KEYS.TOKEN)),
      SecureStore.deleteItemAsync(this.key(KEYS.EXPIRY)),
    ]);
  }

  async reset(
    apolloClient: ApolloClient<NormalizedCacheObject>,
  ): Promise<void> {
    const scope = this.scope;
    await this.clearTokens();
    await this.initialize(apolloClient, scope);
  }
}

export default PublicAccessTokenService.getInstance();
