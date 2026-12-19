// Core
import React, { useContext, useEffect, useMemo } from "react";
import { useQuery } from "@apollo/client";

// API & Context
import { GET_CONFIGURATION } from "@/lib/api/graphql";
import { AuthContext } from "@/lib/context/global/auth.context";
import { useRiderMode } from "@/lib/context/global/rider-mode.context";
import { RIDER_SERVER_MODES } from "@/lib/mode/rider-mode";

// Interfaces
import {
  IConfiguration,
  IConfigurationProviderProps,
} from "@/lib/utils/interfaces";

const DEFAULT_CONFIGURATION: IConfiguration = {
  _id: "",
  riderAppSentryUrl: "",
  currency: "EGP",
  currencySymbol: "EGP",
};

export const ConfigurationContext = React.createContext<
  IConfiguration | undefined
>(DEFAULT_CONFIGURATION);

export const ConfigurationProvider: React.FC<IConfigurationProviderProps> = ({
  children,
}) => {
  const { isAuthReady, token } = useContext(AuthContext);
  const { mode } = useRiderMode();
  const requiresAuthentication = mode === RIDER_SERVER_MODES.SINGLE;

  const { error, data } = useQuery<{ configuration: IConfiguration }>(
    GET_CONFIGURATION,
    {
      skip: !isAuthReady || (requiresAuthentication && !token),
    },
  );

  useEffect(() => {
    if (error && __DEV__) {
      console.warn("Configuration query error:", error.message);
    }
  }, [error]);

  const configuration = useMemo<IConfiguration>(() => {
    const remote = data?.configuration;
    if (!remote) {
      return DEFAULT_CONFIGURATION;
    }

    return {
      ...DEFAULT_CONFIGURATION,
      ...remote,
      currency: remote.currency?.trim() || DEFAULT_CONFIGURATION.currency,
      currencySymbol:
        remote.currencySymbol?.trim() || DEFAULT_CONFIGURATION.currencySymbol,
    };
  }, [data]);

  return (
    <ConfigurationContext.Provider value={configuration}>
      {children}
    </ConfigurationContext.Provider>
  );
};