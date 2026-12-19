import AsyncStorage from "@react-native-async-storage/async-storage";

type SecureStoreModule = {
  isAvailableAsync: () => Promise<boolean>;
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
};

let secureStoreModule: SecureStoreModule | null | undefined;

const getSecureStore = (): SecureStoreModule | null => {
  if (secureStoreModule !== undefined) {
    return secureStoreModule;
  }

  try {
    secureStoreModule = require("expo-secure-store") as SecureStoreModule;
  } catch {
    secureStoreModule = null;
  }

  return secureStoreModule;
};

let secureStoreAvailability: Promise<boolean> | null = null;

const isSecureStoreAvailable = async (): Promise<boolean> => {
  if (!secureStoreAvailability) {
    const secureStore = getSecureStore();
    secureStoreAvailability = secureStore
      ? secureStore.isAvailableAsync().catch(() => false)
      : Promise.resolve(false);
  }

  return secureStoreAvailability;
};

const toSecureStoreKey = (key: string): string =>
  key.trim().replace(/[^a-zA-Z0-9._-]/g, "_");

export const getSecureItem = async (
  key: string,
  legacyKey = key,
): Promise<string | null> => {
  const safeKey = toSecureStoreKey(key);
  if (!safeKey) {
    return null;
  }

  const secureStoreAvailable = await isSecureStoreAvailable();
  const secureStore = secureStoreAvailable ? getSecureStore() : null;

  if (secureStoreAvailable && secureStore) {
    try {
      const secureValue = await secureStore.getItemAsync(safeKey);
      if (secureValue !== null) {
        return secureValue;
      }
    } catch (error) {
      console.warn(
        `Failed to read secure storage key "${safeKey}", clearing entry:`,
        error,
      );
      await secureStore.deleteItemAsync(safeKey).catch(() => undefined);
    }
  }

  if (!legacyKey) {
    return null;
  }

  const legacyValue = await AsyncStorage.getItem(legacyKey).catch(() => null);
  if (legacyValue === null) {
    return null;
  }

  if (secureStoreAvailable && secureStore) {
    try {
      await secureStore.setItemAsync(safeKey, legacyValue);
      await AsyncStorage.removeItem(legacyKey).catch(() => undefined);
      return legacyValue;
    } catch (error) {
      console.warn(
        `Failed to migrate legacy key "${legacyKey}" to secure storage:`,
        error,
      );
      return __DEV__ ? legacyValue : null;
    }
  }

  return __DEV__ ? legacyValue : null;
};

export const setSecureItem = async (
  key: string,
  value: string,
  legacyKey = key,
): Promise<void> => {
  const safeKey = toSecureStoreKey(key);
  if (!safeKey) {
    throw new Error("Secure storage key cannot be empty.");
  }

  if (typeof value !== "string") {
    throw new Error("Secure storage value must be a string.");
  }

  const secureStoreAvailable = await isSecureStoreAvailable();
  const secureStore = secureStoreAvailable ? getSecureStore() : null;

  if (secureStoreAvailable && secureStore) {
    await secureStore.setItemAsync(safeKey, value);
    if (legacyKey) {
      await AsyncStorage.removeItem(legacyKey).catch(() => undefined);
    }
    return;
  }

  if (!__DEV__) {
    throw new Error(
      "Secure storage is unavailable; refusing to persist credentials.",
    );
  }

  if (!legacyKey) {
    throw new Error("Storage key cannot be empty.");
  }

  await AsyncStorage.setItem(legacyKey, value);
};

export const removeSecureItem = async (
  key: string,
  legacyKey = key,
): Promise<void> => {
  const safeKey = toSecureStoreKey(key);
  const secureStoreAvailable = await isSecureStoreAvailable();
  const secureStore = secureStoreAvailable ? getSecureStore() : null;

  const tasks: Promise<unknown>[] = [];

  if (safeKey && secureStoreAvailable && secureStore) {
    tasks.push(secureStore.deleteItemAsync(safeKey).catch(() => undefined));
  }

  if (legacyKey) {
    tasks.push(AsyncStorage.removeItem(legacyKey).catch(() => undefined));
  }

  await Promise.all(tasks);
};