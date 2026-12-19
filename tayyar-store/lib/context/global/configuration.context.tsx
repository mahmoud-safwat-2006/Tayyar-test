// Core
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";

// Interfaces
import {
  IConfiguration,
  IConfigurationProviderProps,
  ILazyQueryResult,
} from "@/lib/utils/interfaces";

// API
import { GET_CONFIGURATION } from "@/lib/apollo/queries";

// Hooks
import { useLazyQueryQL } from "@/lib/hooks/useLazyQueryQL";
import { AuthContext } from "@/lib/context/global/auth.context";
import { useStoreMode } from "@/lib/context/global/store-mode.context";

const DEFAULT_CONFIGURATION: IConfiguration = {
  _id: "",
  currency: "EGP",
  currencySymbol: "EGP",
  restaurantAppSentryUrl: "",
};

export const ConfigurationContext = createContext<IConfiguration | undefined>(
  DEFAULT_CONFIGURATION,
);

export const ConfigurationProvider: React.FC<IConfigurationProviderProps> = ({
  children,
}) => {
  const { isInitialized, token } = useContext(AuthContext);
  const { isSingleVendor } = useStoreMode();

  // API
  const { fetch, loading, error, data } = useLazyQueryQL(GET_CONFIGURATION, {
    debounceMs: 300,
  }) as ILazyQueryResult<
    { configuration: IConfiguration } | undefined,
    undefined
  >;

  const fetchConfiguration = useCallback(() => {
    if (!isInitialized || (isSingleVendor && !token)) return;
    fetch();
  }, [fetch, isInitialized, isSingleVendor, token]);

  useEffect(() => {
    fetchConfiguration();
  }, [fetchConfiguration]);

  const configuration = useMemo<IConfiguration>(() => {
    if (loading || error || !data?.configuration) {
      return DEFAULT_CONFIGURATION;
    }

    return {
      ...DEFAULT_CONFIGURATION,
      ...data.configuration,
      currency: data.configuration.currency || "EGP",
      currencySymbol: data.configuration.currencySymbol || "EGP",
    };
  }, [data, error, loading]);

  return (
    <ConfigurationContext.Provider value={configuration}>
      {children}
    </ConfigurationContext.Provider>
  );
};
